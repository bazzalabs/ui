/**
 * Whether a React Server Component can import every `dist` entry (UI-751).
 *
 *   bun run build && bun run bench:dist-server
 *
 * Runs `react-server-probe.mjs` under Node twice: once with React's client
 * build, to see what each entry exports, then with `--conditions=react-server`,
 * as a Server Component's import runs, every `'use client'` module (ours and
 * the packages') a client reference module. It fails when an entry, ES
 * module or CommonJS, throws as it loads there (a module without
 * `'use client'` that needs React's client build, or extends a
 * `'use client'` module's class), or when an export that isn't a component,
 * a hook or a context is a client reference there or differs from the
 * client's. `BENCH_DIST_ROOT` checks another build of the package (a
 * directory with its `package.json` and `dist`).
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT =
  process.env.BENCH_DIST_ROOT ?? new URL('../../', import.meta.url).pathname
const PROBE = new URL('./react-server-probe.mjs', import.meta.url).pathname

function node(args: string[]): string {
  const run = Bun.spawnSync(['node', ...args], { stderr: 'pipe' })
  if (run.exitCode !== 0) {
    console.error(run.stderr.toString())
    throw new Error(`node ${args.join(' ')} exited with ${run.exitCode}`)
  }
  return run.stdout.toString()
}

const dir = await mkdtemp(join(tmpdir(), 'dist-server-'))
try {
  const clientPass = join(dir, 'client.json')
  node([PROBE, 'client', ROOT, clientPass])
  const { failures, values, references } = JSON.parse(
    node(['--conditions=react-server', PROBE, 'server', ROOT, clientPass]),
  ) as { failures: string[]; values: number; references: number }
  if (failures.length > 0) {
    console.error(
      `A Server Component can't import every entry of dist:\n- ${failures.join('\n- ')}`,
    )
    process.exit(1)
  }
  console.log(
    `A Server Component imports every entry of dist (ES module and CommonJS), with ${references} 'use client' modules as client references, and reads ${values} values that aren't components, hooks or contexts as the client does`,
  )
} finally {
  await rm(dir, { recursive: true, force: true })
}
