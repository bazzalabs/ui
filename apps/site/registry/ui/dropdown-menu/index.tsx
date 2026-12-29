'use client'

import { ScrollArea } from '@base-ui/react/scroll-area'
import {
  DropdownMenu as Primitive,
  useMaybeAsyncMenuCoordinator,
  useMaybeSubmenuContext,
} from '@bazza-ui/react/dropdown-menu'
import { cva } from 'class-variance-authority'
import { CheckIcon, ChevronLeftIcon } from 'lucide-react'
import * as React from 'react'
import { forwardRef, useCallback, useMemo, useRef } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import {
  DiamondSpinner,
  mergeRefs,
  TreeConnector,
  TriangleRightIcon,
} from '@/registry/ui/menu-shared'
import { VirtualizedListContent } from '@/registry/ui/menu-virtualized-list'

const scrollAreaViewportVariants = cva('scroll-py-1 overscroll-none', {
  variants: {
    withScrollFade: {
      true: [
        // Gradient fade effect using CSS custom properties from Base UI ScrollArea
        'before:[--scroll-area-overflow-y-start:inherit] after:[--scroll-area-overflow-y-end:inherit]',
        'before:block after:block',
        'before:absolute after:absolute before:left-0 after:left-0 before:top-0 after:bottom-0',
        'before:w-full after:w-full before:z-10 after:z-10',
        'before:overscroll-contain after:overscroll-contain',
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

const scrollAreaScrollbarVariants = cva([
  'z-10',
  'flex w-1 touch-none select-none mx-0.5 my-2 bg-border/50 rounded-full',
  'data-[hovering]:opacity-100 hover:w-1.5 data-[scrolling]:opacity-100 opacity-0',
  'transition-[width,opacity] duration-150 ease-out',
])

const scrollAreaThumbVariants = cva(
  'relative flex-1 rounded-full bg-muted-foreground/50',
)

const menuItemVariants = cva(
  [
    // Base styles shared by all menu items
    'group group/row flex items-center text-sm select-none',
    'data-[highlighted]:text-accent-foreground',
    'h-8 px-4',
    'data-measuring:w-fit not-data-measuring:w-full',
    // Clip overflow at row level
    'overflow-hidden',
    'relative z-[1]',
    // Highlight background pseudo-element
    'before:absolute before:top-0 before:left-1 before:right-1 before:h-full before:rounded-md before:z-[-1]',
    'data-[highlighted]:before:bg-accent',
  ],
  {
    variants: {
      variant: {
        item: 'gap-2 aria-disabled:opacity-50',
        checkbox: [
          'gap-2 aria-disabled:opacity-50',
          // Pending rows use the highlight background, so adjacent pending
          // rows read as one block.
          'data-pending:before:bg-accent',
          // Only the block's outer corners stay rounded.
          'data-pending:[&:has(+[data-pending])]:before:rounded-b-none',
          'data-pending:[[data-pending]+&]:before:rounded-t-none',
        ],
        radio: 'justify-between gap-2 aria-disabled:opacity-50',
        submenuTrigger: [
          'justify-between gap-4 cursor-default',
          'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          'overflow-x-hidden',
        ],
        subpageTrigger: [
          'justify-between gap-4 cursor-default',
          'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          'overflow-x-hidden',
          'data-[popup-open]:before:bg-accent',
          'data-[popup-open]:text-accent-foreground',
        ],
        subpageBackItem: 'gap-2 aria-disabled:opacity-50',
      },
    },
    defaultVariants: {
      variant: 'item',
    },
  },
)

const inputVariants = cva([
  'w-full bg-transparent text-sm outline-none',
  'placeholder-muted-foreground/70 focus-visible:placeholder-muted-foreground placeholder:transition-[color] placeholder:duration-50 placeholder:ease-in-out group-data-navigating/dropdown-menu-popup:placeholder:transition-none',
  'disabled:cursor-not-allowed disabled:opacity-50',
  'min-h-9.5 max-h-9.5 px-4',
  'caret-blue-500',
])

const listVariants = cva([
  'py-1 outline-none',
  '!min-w-full w-[min(500px,max(var(--row-width,200px),200px))]',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:mt-3',
  // A label that opens the list shouldn't get the full group spacing above it.
  '[&_[bazzaui-dropdown-menu-group-label][data-first]]:mt-1',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:mb-1',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:px-4',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:text-xs',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:font-medium',
  '[&_:where([bazzaui-dropdown-menu-group-label])]:text-muted-foreground',
])

const surfaceVariants = cva('divide-y')

const headerVariants = cva(['flex items-center gap-2', 'px-2 py-2'])

const footerVariants = cva(['flex items-center justify-end gap-2', 'px-2 py-2'])

const subpageBackVariants = cva([
  'inline-flex items-center gap-1.5',
  'rounded-md px-2 py-1 text-xs font-medium',
  'text-muted-foreground transition-colors duration-100 ease-out',
  'hover:bg-accent hover:text-accent-foreground',
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
  'disabled:pointer-events-none disabled:opacity-50',
])

function Root<Payload = unknown>({
  onOpenChange,
  ...props
}: Primitive.Root.Props<Payload>) {
  const handleOpenChange = useCallback(
    (open: boolean, eventDetails: Primitive.Root.OpenChangeEventDetails) => {
      // Prevent closing when clicking on feedback toolbar elements
      if (
        !open &&
        (eventDetails.reason === 'outside-press' ||
          eventDetails.reason === 'focus-out') &&
        eventDetails.event
      ) {
        const target = eventDetails.event.target as Element | null
        const feedbackToolbar = target?.closest(
          '[data-feedback-toolbar="true"]',
        )
        if (feedbackToolbar) {
          eventDetails.cancel()
          return
        }
      }
      onOpenChange?.(open, eventDetails)
    },
    [onOpenChange],
  )

  return <Primitive.Root<Payload> onOpenChange={handleOpenChange} {...props} />
}

const Trigger = Primitive.Trigger

const Portal = Primitive.Portal

const Positioner = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Positioner>
>((props, ref) => {
  const submenuContext = useMaybeSubmenuContext()
  const isSubmenu = !!submenuContext

  const {
    className,
    align = isSubmenu ? 'list-start' : 'start',
    sideOffset = isSubmenu ? -2 : 8,
    ...rest
  } = props

  return (
    <Primitive.Positioner
      ref={ref}
      sideOffset={sideOffset}
      align={align}
      className={cn('z-50', className)}
      {...rest}
    />
  )
})
Positioner.displayName = 'DropdownMenu.Positioner'

const Popup = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Popup>
>(({ className, ...props }, ref) => (
  <Primitive.Popup
    ref={ref}
    className={(state) =>
      cn(
        'border bg-popover z-50 rounded-lg text-sm',
        'drop-shadow-xl',
        'overflow-hidden',
        'group/dropdown-menu-popup',
        !state.isSubmenu && [
          'opacity-100 scale-100',
          'origin-(--transform-origin)',
          'transition-[opacity,scale] duration-150 ease-out',
          'data-[starting-style]:opacity-0 data-[starting-style]:scale-95',
          'data-[ending-style]:opacity-0 data-[ending-style]:scale-95',
        ],
        className,
      )
    }
    {...props}
  />
))
Popup.displayName = 'DropdownMenu.Popup'

const Surface = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Surface>
>(({ className, clearSearchOnClose = 'after-exit', ...props }, ref) => (
  <Primitive.Surface
    ref={ref}
    className={cn(surfaceVariants(), className)}
    clearSearchOnClose={clearSearchOnClose}
    {...props}
  />
))
Surface.displayName = 'DropdownMenu.Surface'

export interface ListProps
  extends Omit<
    React.ComponentProps<typeof Primitive.List>,
    'render' | 'children'
  > {
  viewportRef?: React.Ref<HTMLDivElement>
  /** Maximum height of the scrollable area. */
  maxHeight?: string | number
  /** Whether to show gradient fade at scroll edges. */
  withScrollFade?: boolean
  /**
   * Enable virtualization for large lists.
   * When true, only visible items are rendered for better performance.
   */
  virtualized?: boolean
  /**
   * Estimated size of each item in pixels. Used by virtualizer.
   * Only applies when `virtualized` is true.
   * @default 36
   */
  estimateSize?: number
  /**
   * Number of items to render outside the visible area.
   * Only applies when `virtualized` is true.
   * @default 5
   */
  overscan?: number
  /** Content to render inside the list. */
  children?: React.ReactNode
}

const List = forwardRef<HTMLDivElement, ListProps>(
  (
    {
      className,
      viewportRef,
      maxHeight = 342,
      withScrollFade = true,
      virtualized = false,
      estimateSize = 36,
      overscan = 5,
      children,
      ...props
    },
    ref,
  ) => {
    const listScrollContainerRef = useRef<HTMLDivElement | null>(null)
    const mergedViewportRef = useMemo(
      () => mergeRefs(listScrollContainerRef, viewportRef),
      [viewportRef],
    )
    const maxHeightPx =
      typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight
    const maxHeightNum =
      typeof maxHeight === 'number' ? maxHeight : Number.parseInt(maxHeight, 10)

    if (virtualized) {
      return (
        <ScrollArea.Root>
          <Primitive.List
            ref={ref}
            className={cn(listVariants(), className)}
            {...props}
          >
            {children}
            <VirtualizedListContent
              name="DropdownMenu.List"
              maxHeight={maxHeightNum}
              estimateSize={estimateSize}
              overscan={overscan}
              viewportClassName={scrollAreaViewportVariants({ withScrollFade })}
              GroupLabel={GroupLabel}
              loading={<Loading />}
              empty={<Empty />}
            />
          </Primitive.List>
          <ScrollArea.Scrollbar
            orientation="vertical"
            className={scrollAreaScrollbarVariants()}
          >
            <ScrollArea.Thumb className={scrollAreaThumbVariants()} />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      )
    }

    return (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          ref={mergedViewportRef}
          className={scrollAreaViewportVariants({ withScrollFade })}
          style={{ maxHeight: maxHeightPx }}
        >
          <Primitive.List
            ref={ref}
            className={cn(listVariants(), className)}
            render={<ScrollArea.Content />}
            scrollContainerRef={listScrollContainerRef}
            {...props}
          >
            {children}
            <Loading />
            <Empty />
          </Primitive.List>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          orientation="vertical"
          className={scrollAreaScrollbarVariants()}
        >
          <ScrollArea.Thumb className={scrollAreaThumbVariants()} />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    )
  },
)
List.displayName = 'DropdownMenu.List'

const useDataList = Primitive.useDataList

const Input = forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Primitive.Input>
>(({ className, placeholder = 'Search...', ...props }, ref) => {
  const ac = useMaybeAsyncMenuCoordinator()

  const showInlineLoading = React.useMemo(
    () => ac && !ac.isAnyInitialLoading && ac.isAnyRefetching,
    [ac, ac?.isAnyInitialLoading, ac?.isAnyRefetching],
  )

  return (
    <Primitive.Input
      ref={ref}
      className={cn(inputVariants(), className)}
      placeholder={placeholder}
      render={(props) => (
        <div className="flex items-center justify-between pr-4">
          <input {...props} />
          <div className="size-4 shrink-0">
            {showInlineLoading && <DiamondSpinner className="size-4" />}
          </div>
        </div>
      )}
      {...props}
    />
  )
})
Input.displayName = 'DropdownMenu.Input'

const Item = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Item>
>(({ className, ...props }, ref) => (
  <Primitive.Item
    ref={ref}
    className={cn(menuItemVariants({ variant: 'item' }), className)}
    {...props}
  />
))
Item.displayName = 'DropdownMenu.Item'

const LinkItem = forwardRef<
  HTMLAnchorElement,
  React.ComponentProps<typeof Primitive.LinkItem>
>(({ className, ...props }, ref) => (
  <Primitive.LinkItem
    ref={ref}
    className={cn(menuItemVariants({ variant: 'item' }), className)}
    {...props}
  />
))
LinkItem.displayName = 'DropdownMenu.LinkItem'

const Tree = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Tree>
>(({ className, ...props }, ref) => (
  <Primitive.Tree ref={ref} className={cn(className)} {...props} />
))
Tree.displayName = 'DropdownMenu.Tree'

const TreeItem = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.TreeItem>
>(({ className, ...props }, ref) => (
  <Primitive.TreeItem
    ref={ref}
    className={cn(menuItemVariants({ variant: 'item' }), className)}
    {...props}
  />
))
TreeItem.displayName = 'DropdownMenu.TreeItem'

const CheckboxItem = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.CheckboxItem>
>(({ className, checked, onCheckedChange, children, ...props }, ref) => (
  <Primitive.CheckboxItem
    ref={ref}
    checked={checked}
    onCheckedChange={onCheckedChange}
    className={cn(menuItemVariants({ variant: 'checkbox' }), className)}
    {...props}
  >
    {children}
  </Primitive.CheckboxItem>
))
CheckboxItem.displayName = 'DropdownMenu.CheckboxItem'

const CheckboxItemIndicator = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.CheckboxItemIndicator>
>(({ className, keepMounted = true, ...props }, ref) => (
  <Primitive.CheckboxItemIndicator
    ref={ref}
    className={cn(
      'flex items-center justify-center shrink-0 relative',
      "after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']",
      className,
    )}
    keepMounted={keepMounted}
    render={(props, state) => (
      <Checkbox
        {...props}
        checked={state.checked}
        onClick={(e) => {
          // A shift-click is a range selection; let the row handle it.
          if (e.shiftKey) return
          e.stopPropagation()
          state.toggle()
        }}
      />
    )}
    {...props}
  />
))

const CheckboxGroup = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.CheckboxGroup>
>(({ className, ...props }, ref) => (
  <Primitive.CheckboxGroup
    ref={ref}
    className={cn(
      'data-first:[&_[bazzaui-dropdown-menu-group-label]]:mt-2',
      className,
    )}
    {...props}
  />
))
CheckboxGroup.displayName = 'DropdownMenu.CheckboxGroup'

const CheckboxGroupValue = Primitive.CheckboxGroupValue

const RadioGroup = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.RadioGroup>
>(({ className, ...props }, ref) => (
  <Primitive.RadioGroup
    ref={ref}
    className={cn(
      'data-first:[&_[bazzaui-dropdown-menu-group-label]]:mt-2',
      className,
    )}
    {...props}
  />
))

const RadioGroupValue = Primitive.RadioGroupValue

const RadioItem = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.RadioItem>
>(({ className, ...props }, ref) => (
  <Primitive.RadioItem
    ref={ref}
    className={cn(menuItemVariants({ variant: 'radio' }), className)}
    {...props}
  />
))
RadioItem.displayName = 'DropdownMenu.RadioItem'

const RadioItemIndicator = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.RadioItemIndicator>
>(({ className, children, ...props }, ref) => (
  <Primitive.RadioItemIndicator
    ref={ref}
    keepMounted
    className={cn(
      'size-4 flex items-center justify-center shrink-0 text-transparent data-checked:text-primary/75 data-checked:data-highlighted:text-primary',
      className,
    )}
    {...props}
  >
    {children ?? <CheckIcon className="size-5 shrink-0 " />}
  </Primitive.RadioItemIndicator>
))
RadioItemIndicator.displayName = 'DropdownMenu.RadioItemIndicator'

const Separator = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Separator>
>(({ className, ...props }, ref) => (
  <Primitive.Separator
    ref={ref}
    className={cn('h-px w-full bg-border my-1', className)}
    {...props}
  />
))
Separator.displayName = 'DropdownMenu.Separator'

const Group = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Group>
>(({ className, ...props }, ref) => (
  <Primitive.Group ref={ref} className={className} {...props} />
))
Group.displayName = 'DropdownMenu.Group'

const GroupLabel = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.GroupLabel>
>(({ className, ...props }, ref) => (
  <Primitive.GroupLabel
    ref={ref}
    className={cn(
      'mt-3 mb-1',
      'text-xs font-medium text-muted-foreground px-4',
      className,
    )}
    {...props}
  />
))
GroupLabel.displayName = 'DropdownMenu.GroupLabel'

const GroupValue = Primitive.GroupValue

const Header = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Header>
>(({ className, ...props }, ref) => (
  <Primitive.Header
    ref={ref}
    className={cn(headerVariants(), className)}
    {...props}
  />
))
Header.displayName = 'DropdownMenu.Header'

const Footer = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Footer>
>(({ className, ...props }, ref) => (
  <Primitive.Footer
    ref={ref}
    className={cn(footerVariants(), className)}
    {...props}
  />
))
Footer.displayName = 'DropdownMenu.Footer'

function Submenu({
  onOpenChange,
  ...props
}: React.ComponentProps<typeof Primitive.Submenu>) {
  const handleOpenChange = useCallback(
    (
      open: boolean,
      eventDetails: Parameters<
        NonNullable<
          React.ComponentProps<typeof Primitive.Submenu>['onOpenChange']
        >
      >[1],
    ) => {
      // Prevent closing when clicking on feedback toolbar elements
      if (
        !open &&
        (eventDetails.reason === 'outside-press' ||
          eventDetails.reason === 'focus-out') &&
        eventDetails.event
      ) {
        const target = eventDetails.event.target as Element | null
        const feedbackToolbar = target?.closest(
          '[data-feedback-toolbar="true"]',
        )
        if (feedbackToolbar) {
          eventDetails.cancel()
          return
        }
      }
      onOpenChange?.(open, eventDetails)
    },
    [onOpenChange],
  )

  return <Primitive.Submenu onOpenChange={handleOpenChange} {...props} />
}

const SubmenuTrigger = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.SubmenuTrigger>
>(({ className, children, ...props }, ref) => (
  <Primitive.SubmenuTrigger
    ref={ref}
    className={cn(menuItemVariants({ variant: 'submenuTrigger' }), className)}
    {...props}
  >
    {children}

    <Primitive.SubmenuTriggerIndicator
      className={cn(
        'size-4 shrink-0 text-muted-foreground/50',
        'group-data-[popup-open]/row:text-muted-foreground',
        'group-data-[popup-open]/row:group-data-[popup-focused]/row:text-foreground',
        'transition-colors duration-50 ease-out',
      )}
    >
      <TriangleRightIcon className="size-4" />
    </Primitive.SubmenuTriggerIndicator>
  </Primitive.SubmenuTrigger>
))
SubmenuTrigger.displayName = 'DropdownMenu.SubmenuTrigger'

const SubmenuTriggerIndicator = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.SubmenuTriggerIndicator>
>(({ className, children, ...props }, ref) => (
  <Primitive.SubmenuTriggerIndicator
    ref={ref}
    className={cn(
      'size-4 shrink-0 text-muted-foreground/50',
      'group-data-[popup-open]/row:text-muted-foreground',
      'group-data-[highlighted]/row:text-foreground',
      'transition-colors duration-50 ease-out',
      className,
    )}
    {...props}
  >
    {children ?? <TriangleRightIcon className="size-4" />}
  </Primitive.SubmenuTriggerIndicator>
))
SubmenuTriggerIndicator.displayName = 'DropdownMenu.SubmenuTriggerIndicator'

const Subpage = Primitive.Subpage

const SubpageTrigger = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.SubpageTrigger>
>(({ className, children, ...props }, ref) => (
  <Primitive.SubpageTrigger
    ref={ref}
    className={cn(menuItemVariants({ variant: 'item' }), className)}
    {...props}
  >
    {children}
  </Primitive.SubpageTrigger>
))
SubpageTrigger.displayName = 'DropdownMenu.SubpageTrigger'

const SubpageBackItem = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.SubpageBackItem>
>(({ className, ...props }, ref) => (
  <Primitive.SubpageBackItem
    ref={ref}
    className={cn(menuItemVariants({ variant: 'subpageBackItem' }), className)}
    {...props}
  />
))
SubpageBackItem.displayName = 'DropdownMenu.SubpageBackItem'

const SubpageBack = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Primitive.SubpageBack>
>(({ className, children, ...props }, ref) => (
  <Primitive.SubpageBack
    ref={ref}
    className={cn(subpageBackVariants(), className)}
    {...props}
  >
    {children ?? (
      <>
        <ChevronLeftIcon className="size-3.5 shrink-0" />
        Back
      </>
    )}
  </Primitive.SubpageBack>
))
SubpageBack.displayName = 'DropdownMenu.SubpageBack'

const Empty = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Primitive.Empty>, 'children'> & {
    children?: React.ReactNode
  }
>(({ className, children, ...props }, ref) => (
  <Primitive.Empty
    ref={ref}
    className={cn(
      'flex items-center justify-center h-8 text-muted-foreground text-sm',
      className,
    )}
    {...props}
  >
    {children ?? 'No matching options.'}
  </Primitive.Empty>
))
Empty.displayName = 'DropdownMenu.Empty'

const Loading = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Primitive.Loading>, 'children'> & {
    children?: React.ReactNode
  }
>(({ className, children, ...props }, ref) => (
  <Primitive.Loading
    ref={ref}
    className={cn(
      'flex items-center justify-center h-8 text-muted-foreground text-sm',
      className,
    )}
    {...props}
  >
    {children ?? <DiamondSpinner className="size-5" />}
  </Primitive.Loading>
))
Loading.displayName = 'DropdownMenu.Loading'

const Arrow = Primitive.Arrow

const Backdrop = Primitive.Backdrop

const FocusZone = Primitive.FocusZone

const Shortcut = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.Shortcut>
>(({ className, ...props }, ref) => (
  <Primitive.Shortcut
    ref={ref}
    className={cn('ml-auto text-xs text-muted-foreground', className)}
    {...props}
  />
))
Shortcut.displayName = 'DropdownMenu.Shortcut'

const Icon = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.Icon>
>(({ className, ...props }, ref) => (
  <Primitive.Icon
    ref={ref}
    className={cn(
      'min-h-4 min-w-4 size-4 flex items-center justify-center shrink-0',
      'text-muted-foreground group-data-[highlighted]/row:text-primary',
      className,
    )}
    {...props}
  />
))
Icon.displayName = 'DropdownMenu.Icon'

const ScrollUpArrow = Primitive.ScrollUpArrow

const ScrollDownArrow = Primitive.ScrollDownArrow

// ============================================================================
// Compound Export
// ============================================================================

export const DropdownMenu = {
  createHandle: Primitive.createHandle,
  defineNodes: Primitive.defineNodes,
  useAsyncMenuCoordinator: Primitive.useAsyncMenuCoordinator,
  useLoader: Primitive.useLoader,
  useMaybeAsyncMenuCoordinator: Primitive.useMaybeAsyncMenuCoordinator,
  useMaybeDataList: Primitive.useMaybeDataList,
  Root,
  Trigger,
  Portal,
  Positioner,
  Popup,
  Surface,
  List,
  useDataList,
  Input,
  Item,
  LinkItem,
  Tree,
  TreeItem,
  TreeConnector,
  CheckboxItem,
  CheckboxItemIndicator,
  CheckboxGroup,
  CheckboxGroupValue,
  RadioGroup,
  RadioGroupValue,
  RadioItem,
  RadioItemIndicator,
  Separator,
  Group,
  GroupLabel,
  GroupValue,
  Header,
  Footer,
  FocusZone,
  Submenu,
  SubmenuTrigger,
  SubmenuTriggerIndicator,
  Subpage,
  SubpageTrigger,
  SubpageBackItem,
  SubpageBack,
  Empty,
  Loading,
  Arrow,
  Backdrop,
  Shortcut,
  Icon,
  ScrollUpArrow,
  ScrollDownArrow,
}

// What a menu made from data needs beside the parts
export type {
  AsyncNodesConfig,
  BreadcrumbNode,
  CheckboxGroupDef,
  CheckboxItemDef,
  CheckboxItemRenderParams,
  GroupDef,
  GroupLabelRenderParams,
  GroupRenderParams,
  ItemDef,
  ItemRenderParams,
  LinkItemDef,
  LinkItemRenderParams,
  NodeDef,
  RadioGroupDef,
  RadioItemDef,
  RadioItemRenderParams,
  RowRenderContext,
  SeparatorDef,
  SubmenuDef,
  SubmenuRenderParams,
  SubpageContentRenderParams,
  SubpageDef,
  SubpageTriggerRenderParams,
  TreeItemDef,
  TreeItemRenderParams,
} from '@bazza-ui/react/dropdown-menu'
export {
  defineCheckboxGroup,
  defineRadioGroup,
} from '@bazza-ui/react/dropdown-menu'
export {
  BrailleMorphSpinner,
  type BrailleMorphSpinnerProps,
  DiamondCheckmark,
  DiamondSpinner,
  LabelWithBreadcrumbs,
  TreeConnector,
  TriangleRightIcon,
} from '@/registry/ui/menu-shared'

// Check Icon (for radio items)
export { CheckIcon }
