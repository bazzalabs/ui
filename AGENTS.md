# @bazza-ui

React component library monorepo (Turborepo + Bun workspaces).

## Package Manager

Use **bun** exclusively. Never use npm/yarn/pnpm/npx.

## Commands

```sh
bun run type-check    # TypeScript check
bun run test          # Run tests (Vitest)
bun run build         # Build all packages
bun run check:fix     # Format + lint (Biome), then lint packages/react parts (oxlint)
```

## Heavy commands

When `berth` is installed (`command -v berth`), run heavy commands through it.
It waits until the machine has room, then runs the command. Without it, run the
same commands directly.

```sh
berth run test -- bun run test              # Vitest, jsdom and Chromium
berth run type-check -- bun run type-check
berth run build -- bun run build
berth run bench -- bun run bench            # also bench:boot and bench:browser, in packages/react
```

- Use the same profile with `--filter`. A single test file can run directly.
- Waiting is normal. Don't stop someone else's job, and don't make a lock of
  your own. The `bench` profile already keeps every other job off the machine.
- In a Ship chat, add `--rex-tab <window ID from ship_rex_tab>` before the `--`,
  so the user can watch the job.
- When this machine is full, `berth run <profile> --on any -- <command>` uses
  whichever machine has room first, with your uncommitted changes. Files the
  command writes, such as `dist`, stay there. Not for `bench`: timings from
  different machines can't be compared.
- On macOS, two `own-layer` browser tests in `packages/react` fail, with or
  without berth (UI-873).
- Pushing runs the build through berth (the pre-push hook), so it can wait too.
- Never run a dev server or watcher through berth: it would hold its room until
  it's stopped.
- Costs are in `berth.toml`. Raise one there when a normal run outgrows it.

## Worktrees

Use **worktrunk** (`wt`) directly. The old `bun run wt` wrapper does not exist.

```sh
wt config state default-branch set canary  # One-time local setup
wt switch -c <branch>                      # Create a branch/worktree from canary
wt switch -c <branch> -b @                 # Create from the current HEAD
wt list                                    # List worktrees, status, and portless URLs
wt remove <branch> --no-delete-branch      # Remove worktree; let gh stack own branches
wt release stable|canary|rc                # Set NEXT_PUBLIC_RELEASE_TYPE for this worktree
```

New worktrees use worktrunk's default sibling layout (`../ui.<branch>`). Portless
serves the web app at `https://<last-branch-segment>.bazza-ui.localhost` (the
trunk worktree serves at `https://bazza-ui.localhost`). The URL follows the
checked-out branch, so it changes when gh stack switches branches in a
worktree — run `portless list` for live routes or `wt list` for expected URLs.

To open the web app from another device, run `bun run dev:tailnet` instead of
`bun run dev`: it runs everything `bun run dev` does (the package watchers too),
and also shares `apps/site` on the tailnet over HTTPS at
`https://<machine>.<tailnet>.ts.net:<port>` with devdoor, an internal bazzalabs
tool installed once per machine. The port belongs to the worktree for good, so
the URL is the same after every restart: devdoor prints it when the server
starts, and `devdoor url web` prints it any time. It is the same session as
`bun run dev` with sharing on, so it replaces a running `bun run dev` in that
worktree (stop that one first) and never runs beside it. Without devdoor, use
`bun run dev`.

Project hooks in `.config/wt.toml` run `wt step copy-ignored` (copying the
gitignored env files whitelisted in the root `.worktreeinclude`) and
`bun install` when a worktree is created. On first use, approve
the project hooks when prompted, or pre-approve them with `wt config approvals add`.
Install shell integration with `wt config shell install` if `wt switch` should
change the current shell directory.

## GitHub Stacks

This repo uses **GitHub stacks** (`gh stack`, the `github/gh-stack` CLI
extension) for stacked branches and pull requests. Worktrunk manages
directories; `gh stack` manages branch/stack/PR state.

- Treat one worktree as one independent stack. Do not spread branches from the
  same stack across multiple worktrees.
- Always use the non-interactive forms: `gh stack init --base canary <branch>`,
  `gh stack add -Am "<title>" [<branch>]`, `gh stack submit --auto`,
  `gh stack view --json`. Bare `gh stack view` / `submit` / `modify` open TUIs
  and block.
- Commit with plain `git commit` **on a stack branch only** — one commit per
  branch, subject in conventional-commit form. Never commit on `canary` or
  `main`. Never `git push` or `gh pr create`; `gh stack submit` / `gh stack
  push` are the only push paths.
- Branches created by `wt switch -c` are plain git branches until adopted with
  `gh stack init --base canary <branch>` or created via `gh stack add`.
- To stack on a branch that is checked out in another worktree, run
  `gh stack checkout <branch>` in this worktree first (it pulls the stack
  definition from GitHub), then `gh stack add`.
- Remove worktrees with `wt remove <branch> --no-delete-branch`; use
  `gh stack sync --prune` after PRs merge so merged branches are dropped.
- Legacy stacks built with Graphite (`gt`) must be adopted with
  `gh stack init --base canary <branch-1> <branch-2> ...` before further work.
  Never mix `gt` and `gh stack` on the same stack.
- Trunks are `main` and `canary`. New worktrees should default to `canary`; if
  not, run `wt config state default-branch set canary`.

## Rules

- **Never run `bun run dev`** - assume the dev server is already running
- Check `package.json` scripts before running commands

## Releasing

```sh
bun run changeset     # Add a changeset
bun run ci:version    # Version packages
bun run ci:publish    # Publish to npm
```
