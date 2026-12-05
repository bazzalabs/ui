/**
 * What a `bench:boot` target's bundle gives the page as it evaluates: how to
 * make its data (`prepare`, untimed), mount many closed menus, and mount the
 * one menu the bench drives. Each target's entry calls `defineTarget`.
 */
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { Size } from '../fixtures/data.js'

export interface BootTarget {
  /** Makes what the menus show: the app's data, there before any menu is. */
  prepare(size: Size): void
  /** Renders `count` closed menus; resolves as React commits them. */
  mountClosed(container: HTMLElement, count: number): Promise<void>
  /** Renders the menu the bench drives; resolves as React commits it. */
  mount(container: HTMLElement): Promise<void>
  unmount(): void
  /** Facts about its data the bench steers by: a row's place among its menu's rows. */
  info(): Readonly<Record<string, readonly string[]>>
}

declare global {
  interface Window {
    __bootTarget?: BootTarget
  }
}

interface TargetSpec<Data> {
  prepare(size: Size): Data
  /** One closed menu: its trigger only. */
  Closed: React.ComponentType<{ data: Data; index: number }>
  /** The menu the bench drives, with whatever it needs beside it. */
  Interactive: React.ComponentType<{ data: Data }>
  info?: (data: Data) => Readonly<Record<string, readonly string[]>>
}

/** Calls `onCommit` as React commits it: its layout effect runs in the commit. */
function Committed({
  onCommit,
  children,
}: {
  onCommit: () => void
  children: React.ReactNode
}) {
  React.useLayoutEffect(() => onCommit(), [onCommit])
  return children
}

export function defineTarget<Data>(spec: TargetSpec<Data>) {
  let data: Data | undefined
  let root: Root | undefined
  const render = (container: HTMLElement, children: React.ReactNode) =>
    new Promise<void>((resolve) => {
      root?.unmount()
      root = createRoot(container)
      root.render(<Committed onCommit={resolve}>{children}</Committed>)
    })
  const ready = () => {
    if (data === undefined) throw new Error('prepare() first')
    return data
  }
  window.__bootTarget = {
    prepare(size) {
      data = spec.prepare(size)
    },
    mountClosed(container, count) {
      const at = ready()
      return render(
        container,
        Array.from({ length: count }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of identical menus
          <spec.Closed key={index} data={at} index={index} />
        )),
      )
    },
    mount(container) {
      const at = ready()
      return render(container, <spec.Interactive data={at} />)
    },
    unmount() {
      root?.unmount()
      root = undefined
    },
    info() {
      return spec.info?.(ready()) ?? {}
    },
  }
}

/** Row labels of a family's typical menu: `Label 0001`… */
export function rowLabels(count: number): string[] {
  return Array.from(
    { length: count },
    (_, index) => `Label ${String(index + 1).padStart(4, '0')}`,
  )
}
