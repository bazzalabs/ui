'use client'

import { Tabs } from '@base-ui/react/tabs'
import {
  type ComponentType,
  type LazyExoticComponent,
  lazy,
  type ReactNode,
  type RefObject,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { Look } from '@/lib/menus'
import { useLook } from './look-switch'
import { Queries } from './queries'

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/** The example's component, loaded the first time it's shown. */
function componentOf(look: Look, name: string) {
  const path = `${look}/${name}`
  const known = loaded.get(path)
  if (known) return known
  const [folder, example] = name.split('/')
  const component = lazy(
    () => import(`../registry/examples/${look}/${folder}/${example}/index.tsx`),
  )
  loaded.set(path, component)
  return component
}

/** Whether an element has been within half a screen of the window. Stays true from then on. */
export function useNear(element: RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!element.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: '50%' },
    )
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [element])
  return near
}

interface PreviewProps {
  readonly name: string
  /** The looks it's made in, or just `styled` when it's in no menu's two. */
  readonly looks: readonly Look[]
  readonly height?: string
}

/** The example itself. Loads as a reader comes near. */
function Preview({ name, looks, height }: PreviewProps) {
  const preview = useRef<HTMLDivElement>(null)
  const near = useNear(preview)
  const chosen = useLook()
  const look = looks.includes(chosen) ? chosen : 'styled'
  const Component = componentOf(look, name)
  return (
    <div
      ref={preview}
      className="preview example-preview"
      style={{ minBlockSize: height }}
    >
      {near && (
        <Queries>
          <Suspense
            fallback={<p className="example-loading">Loading the example…</p>}
          >
            <Component />
          </Suspense>
        </Queries>
      )}
    </div>
  )
}

interface ExampleViewProps extends PreviewProps {
  readonly label: string
  /** Its code. */
  readonly children?: ReactNode
}

/** The example, and its code under it. */
export const ExampleView = ({
  label,
  children,
  ...preview
}: ExampleViewProps) => (
  <section className="example" aria-label={label}>
    <Preview {...preview} />
    {children}
  </section>
)

interface ExampleCodeProps {
  readonly files: readonly { readonly name: string; readonly code: ReactNode }[]
}

/** The code of an example: its focused lines until a reader opens the rest. */
export function ExampleCode({ files }: ExampleCodeProps) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState(files[0]?.name)
  return (
    <Tabs.Root
      className="example-code"
      data-open={open || undefined}
      value={open ? file : files[0]?.name}
      onValueChange={setFile}
    >
      {files.length > 1 && (
        <Tabs.List className="tabs">
          {files.map(({ name }) => (
            <Tabs.Tab key={name} className="tab" value={name}>
              {name}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      )}
      {files.map(({ name, code }) => (
        <Tabs.Panel key={name} value={name} tabIndex={-1}>
          {code}
        </Tabs.Panel>
      ))}
      <button
        type="button"
        className="example-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Show less' : 'Show all'}
      </button>
    </Tabs.Root>
  )
}
