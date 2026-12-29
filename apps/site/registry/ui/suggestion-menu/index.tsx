'use client'

import { ScrollArea } from '@base-ui/react/scroll-area'
import { SuggestionMenu as Primitive } from '@bazza-ui/react/suggestion-menu'
import { cva } from 'class-variance-authority'
import type * as React from 'react'
import { forwardRef, useCallback, useRef } from 'react'
import { cn } from '@/lib/utils'
import { DiamondSpinner, TreeConnector } from '@/registry/ui/menu-shared'

const itemVariants = cva([
  'group/row flex items-center gap-2 text-sm select-none cursor-default',
  'data-[highlighted]:text-accent-foreground',
  'h-8 px-4 w-full overflow-hidden relative z-[1]',
  // Highlight background, inset from the popup edges.
  'before:absolute before:top-0 before:left-1 before:right-1 before:h-full before:rounded-md before:z-[-1]',
  'data-[highlighted]:before:bg-accent',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-50 aria-disabled:opacity-50',
])

const scrollAreaViewportVariants = cva('scroll-py-1 overscroll-none', {
  variants: {
    withScrollFade: {
      true: [
        // Gradient fade at the scroll edges, from Base UI ScrollArea's overflow variables.
        'before:[--scroll-area-overflow-y-start:inherit] after:[--scroll-area-overflow-y-end:inherit]',
        'before:block after:block',
        'before:absolute after:absolute before:left-0 after:left-0 before:top-0 after:bottom-0',
        'before:w-full after:w-full before:z-10 after:z-10',
        'before:pointer-events-none after:pointer-events-none',
        'before:bg-gradient-to-b before:from-popover before:to-transparent',
        'after:bg-gradient-to-t after:from-popover after:to-transparent',
        'before:h-[min(24px,var(--scroll-area-overflow-y-start,0px))] after:h-[min(24px,var(--scroll-area-overflow-y-end,24px))]',
      ],
      false: '',
    },
  },
  defaultVariants: {
    withScrollFade: true,
  },
})

const Root = Primitive.Root

const Portal = Primitive.Portal

const Positioner = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Positioner>
>(({ className, sideOffset = 8, ...props }, ref) => (
  <Primitive.Positioner
    ref={ref}
    sideOffset={sideOffset}
    className={cn('z-50 outline-none', className)}
    {...props}
  />
))
Positioner.displayName = 'SuggestionMenu.Positioner'

const Popup = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Popup>
>(({ className, ...props }, ref) => (
  <Primitive.Popup
    ref={ref}
    className={(state) =>
      cn(
        'w-64 rounded-lg border bg-popover text-popover-foreground text-sm',
        'drop-shadow-xl overflow-hidden outline-none',
        'origin-(--transform-origin)',
        'opacity-100 scale-100 transition-[opacity,scale] duration-150 ease-out',
        'motion-reduce:transition-none',
        'data-[starting-style]:opacity-0 data-[starting-style]:scale-95',
        'data-[ending-style]:opacity-0 data-[ending-style]:scale-95',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Popup.displayName = 'SuggestionMenu.Popup'

const Surface = Primitive.Surface

export interface ListProps
  extends Omit<React.ComponentProps<typeof Primitive.List>, 'render'> {
  viewportRef?: React.Ref<HTMLDivElement>
  /** Maximum height of the scrollable area; never taller than the room left on screen. */
  maxHeight?: string | number
  /** Whether to fade the list out at its scroll edges. */
  withScrollFade?: boolean
}

const List = forwardRef<HTMLDivElement, ListProps>(
  (
    {
      className,
      viewportRef,
      maxHeight = 320,
      withScrollFade = true,
      children,
      ...props
    },
    ref,
  ) => {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null)
    const mergedViewportRef = useCallback(
      (node: HTMLDivElement | null) => {
        scrollContainerRef.current = node
        if (typeof viewportRef === 'function') viewportRef(node)
        else if (viewportRef) viewportRef.current = node
      },
      [viewportRef],
    )
    const maxHeightValue =
      typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight

    return (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          ref={mergedViewportRef}
          className={scrollAreaViewportVariants({ withScrollFade })}
          style={{
            maxHeight: `min(${maxHeightValue}, var(--available-height, ${maxHeightValue}))`,
          }}
        >
          <Primitive.List
            ref={ref}
            className={(state) =>
              cn(
                // ScrollArea.Content sets `min-width: fit-content`, which lets the
                // widest row push past the popup's width; rows truncate instead.
                'py-1 outline-none !min-w-0',
                typeof className === 'function' ? className(state) : className,
              )
            }
            render={<ScrollArea.Content />}
            scrollContainerRef={scrollContainerRef}
            {...props}
          >
            {children}
          </Primitive.List>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          orientation="vertical"
          className={cn(
            'z-10 mx-0.5 my-2 flex w-1 touch-none select-none rounded-full bg-border/50',
            'opacity-0 data-[hovering]:opacity-100 data-[scrolling]:opacity-100 hover:w-1.5',
            'transition-[width,opacity] duration-150 ease-out',
          )}
        >
          <ScrollArea.Thumb className="relative flex-1 rounded-full bg-muted-foreground/50" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    )
  },
)
List.displayName = 'SuggestionMenu.List'

const Item = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Item>
>(({ className, ...props }, ref) => (
  <Primitive.Item
    ref={ref}
    className={(state) =>
      cn(
        itemVariants(),
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Item.displayName = 'SuggestionMenu.Item'

const LinkItem = forwardRef<
  HTMLAnchorElement,
  React.ComponentProps<typeof Primitive.LinkItem>
>(({ className, ...props }, ref) => (
  <Primitive.LinkItem
    ref={ref}
    className={(state) =>
      cn(
        itemVariants(),
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
LinkItem.displayName = 'SuggestionMenu.LinkItem'

const Tree = Primitive.Tree

const TreeItem = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.TreeItem>
>(({ className, ...props }, ref) => (
  <Primitive.TreeItem
    ref={ref}
    className={(state) =>
      cn(
        itemVariants(),
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
TreeItem.displayName = 'SuggestionMenu.TreeItem'

const Group = Primitive.Group

const GroupValue = Primitive.GroupValue

const GroupLabel = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.GroupLabel>
>(({ className, ...props }, ref) => (
  <Primitive.GroupLabel
    ref={ref}
    className={(state) =>
      cn(
        'mt-3 mb-1 px-4 text-xs font-medium text-muted-foreground',
        // A label that opens the list, or follows a separator, needs less room above it.
        'data-[first]:mt-1 [[bazzaui-suggestion-menu-separator]+*>&]:mt-2',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
GroupLabel.displayName = 'SuggestionMenu.GroupLabel'

const Separator = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Separator>
>(({ className, ...props }, ref) => (
  <Primitive.Separator
    ref={ref}
    className={(state) =>
      cn(
        'my-1 h-px w-full bg-border',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Separator.displayName = 'SuggestionMenu.Separator'

const Icon = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.Icon>
>(({ className, ...props }, ref) => (
  <Primitive.Icon
    ref={ref}
    className={(state) =>
      cn(
        'flex size-4 min-h-4 min-w-4 shrink-0 items-center justify-center',
        'text-muted-foreground group-data-[highlighted]/row:text-primary',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Icon.displayName = 'SuggestionMenu.Icon'

export interface ShortcutProps extends React.ComponentProps<'span'> {
  /** The keys, shown one `<kbd>` each, e.g. `['⌘', '⌥', '1']`. */
  keys: string[]
}

/**
 * An editor shortcut shown at the end of a row, as a hint for next time.
 * It's only a label: the menu doesn't bind the keys, so typing stays with the host.
 */
const Shortcut = forwardRef<HTMLSpanElement, ShortcutProps>(
  ({ className, keys, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(
        'ml-auto flex shrink-0 items-center gap-0.5 pl-4',
        'text-xs font-medium text-muted-foreground',
        className,
      )}
      {...props}
    >
      {keys.map((key, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: keys can repeat and never reorder
        <kbd key={i} className="min-w-3 text-center font-sans">
          {key}
        </kbd>
      ))}
    </span>
  ),
)
Shortcut.displayName = 'SuggestionMenu.Shortcut'

const Empty = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Primitive.Empty>, 'children'> & {
    children?: React.ReactNode
  }
>(({ className, children, ...props }, ref) => (
  <Primitive.Empty
    ref={ref}
    className={(state) =>
      cn(
        'flex h-8 items-center justify-center text-sm text-muted-foreground',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  >
    {children ?? 'No results.'}
  </Primitive.Empty>
))
Empty.displayName = 'SuggestionMenu.Empty'

const Loading = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Primitive.Loading>, 'children'> & {
    children?: React.ReactNode
  }
>(({ className, children, ...props }, ref) => (
  <Primitive.Loading
    ref={ref}
    className={(state) =>
      cn(
        'flex h-8 items-center justify-center text-sm text-muted-foreground',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  >
    {children ?? (
      <DiamondSpinner role="img" aria-label="Loading" className="size-5" />
    )}
  </Primitive.Loading>
))
Loading.displayName = 'SuggestionMenu.Loading'

const Header = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Header>
>(({ className, ...props }, ref) => (
  <Primitive.Header
    ref={ref}
    className={(state) =>
      cn(
        'flex items-center gap-2 border-b p-2',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Header.displayName = 'SuggestionMenu.Header'

const Footer = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Footer>
>(({ className, ...props }, ref) => (
  <Primitive.Footer
    ref={ref}
    className={(state) =>
      cn(
        'flex items-center justify-end gap-2 border-t p-2',
        typeof className === 'function' ? className(state) : className,
      )
    }
    {...props}
  />
))
Footer.displayName = 'SuggestionMenu.Footer'

const Arrow = Primitive.Arrow

const ScrollUpArrow = Primitive.ScrollUpArrow

const ScrollDownArrow = Primitive.ScrollDownArrow

export const SuggestionMenu = {
  Root,
  Portal,
  Positioner,
  Popup,
  Surface,
  List,
  Item,
  LinkItem,
  Tree,
  TreeItem,
  TreeConnector,
  Group,
  GroupLabel,
  GroupValue,
  Separator,
  Icon,
  Shortcut,
  Empty,
  Loading,
  Header,
  Footer,
  Arrow,
  ScrollUpArrow,
  ScrollDownArrow,
  Handle: Primitive.Handle,
  createHandle: Primitive.createHandle,
  defineNodes: Primitive.defineNodes,
  attachTextTrigger: Primitive.attachTextTrigger,
  useTextTrigger: Primitive.useTextTrigger,
  useDataList: Primitive.useDataList,
  useAsyncMenuCoordinator: Primitive.useAsyncMenuCoordinator,
  useLoader: Primitive.useLoader,
}

// What a menu made from data needs beside the parts
export type {
  GroupDef,
  ItemDef,
  LinkItemDef,
  NodeDef,
  SeparatorDef,
  SuggestionMenuTextTrigger,
  SuggestionMenuTextTriggerMatch,
  TreeItemDef,
} from '@bazza-ui/react/suggestion-menu'
export {
  BrailleMorphSpinner,
  type BrailleMorphSpinnerProps,
  DiamondSpinner,
} from '@/registry/ui/menu-shared'
