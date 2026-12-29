'use client'

import { ScrollArea } from '@base-ui/react/scroll-area'
import { Combobox as Primitive } from '@bazza-ui/react/combobox'
import { cva } from 'class-variance-authority'
import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react'
import type * as React from 'react'
import { createContext, forwardRef, useContext } from 'react'
import { cn } from '@/lib/utils'
import { withClassName } from '@/registry/ui/menu-shared'

const scrollAreaViewportVariants = cva('scroll-py-1', {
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

const itemVariants = cva([
  // Base styles shared by all items
  'group group/row flex items-center text-sm select-none',
  'data-[highlighted]:text-accent-foreground',
  'h-8 px-4',
  'w-full',
  // Clip overflow at row level
  'overflow-hidden',
  'relative z-[1]',
  // Highlight background pseudo-element
  'before:absolute before:top-0 before:left-1 before:right-1 before:h-full before:rounded-md before:z-[-1]',
  'data-[highlighted]:before:bg-accent',
  // Item-specific
  'justify-between gap-2 aria-disabled:opacity-50',
])

// The field you type in: the InputWrapper, or the Input when it has none.
const fieldVariants = cva([
  'h-9 w-full min-w-0 rounded-md border border-input px-3 text-sm',
  'bg-transparent dark:bg-input/30',
  'shadow-xs outline-none transition-[color,box-shadow]',
])

const listVariants = cva(['py-1 outline-none'])

const surfaceVariants = cva('divide-y')

const Root = Primitive.Root

const InputWrapperContext = createContext(false)

const InputWrapper = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.InputWrapper>
>(({ className, ...props }, ref) => (
  <InputWrapperContext.Provider value={true}>
    <Primitive.InputWrapper
      ref={ref}
      className={withClassName(
        [
          fieldVariants(),
          'flex items-center gap-2 cursor-text',
          'has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50',
          'has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50',
          'has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40',
        ],
        className,
      )}
      {...props}
    />
  </InputWrapperContext.Provider>
))
InputWrapper.displayName = 'Combobox.InputWrapper'

const Input = forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Primitive.Input>
>(({ className, ...props }, ref) => {
  const isWrapped = useContext(InputWrapperContext)

  return (
    <Primitive.Input
      ref={ref}
      className={withClassName(
        [
          'placeholder:text-muted-foreground caret-blue-500',
          'disabled:cursor-not-allowed',
          isWrapped
            ? 'size-full min-w-0 bg-transparent outline-none'
            : cn(
                fieldVariants(),
                'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
                'disabled:opacity-50',
                'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
              ),
        ],
        className,
      )}
      {...props}
    />
  )
})
Input.displayName = 'Combobox.Input'

const Clear = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Primitive.Clear>
>(({ className, children, ...props }, ref) => (
  <Primitive.Clear
    ref={ref}
    className={withClassName(
      [
        'relative size-4 flex items-center justify-center shrink-0 rounded-sm',
        'text-muted-foreground hover:text-foreground',
        'transition-colors duration-100 ease-out',
        "after:absolute after:-inset-2 after:content-['']",
        'disabled:pointer-events-none disabled:opacity-50',
      ],
      className,
    )}
    {...props}
  >
    {children ?? <XIcon className="size-4 shrink-0" />}
  </Primitive.Clear>
))
Clear.displayName = 'Combobox.Clear'

const Icon = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.Icon>
>(({ className, children, ...props }, ref) => (
  <Primitive.Icon
    ref={ref}
    className={withClassName(
      [
        'min-h-4 min-w-4 size-4 flex items-center justify-center shrink-0',
        'text-muted-foreground cursor-default',
      ],
      className,
    )}
    {...props}
  >
    {children ?? <ChevronDownIcon className="size-4 shrink-0" />}
  </Primitive.Icon>
))
Icon.displayName = 'Combobox.Icon'

const Portal = Primitive.Portal

const Positioner = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Positioner>
>(({ className, sideOffset = 8, ...props }, ref) => (
  <Primitive.Positioner
    ref={ref}
    sideOffset={sideOffset}
    className={withClassName('z-50', className)}
    {...props}
  />
))
Positioner.displayName = 'Combobox.Positioner'

const Popup = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Popup>
>(({ className, ...props }, ref) => (
  <Primitive.Popup
    ref={ref}
    className={withClassName(
      [
        'border bg-popover z-50 rounded-lg text-sm',
        'min-w-[max(200px,var(--anchor-width))] max-w-[500px] w-full',
        'drop-shadow-xl',
        'overflow-hidden',
        'origin-(--transform-origin)',
        'opacity-100 scale-100',
        'transition-[opacity,scale] duration-150 ease-out',
        'data-[starting-style]:opacity-0 data-[starting-style]:scale-95',
        'data-[ending-style]:opacity-0 data-[ending-style]:scale-95',
      ],
      className,
    )}
    {...props}
  />
))
Popup.displayName = 'Combobox.Popup'

const Surface = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Surface>
>(({ className, ...props }, ref) => (
  <Primitive.Surface
    ref={ref}
    className={withClassName(surfaceVariants(), className)}
    autoHighlightFirst="selected"
    {...props}
  />
))
Surface.displayName = 'Combobox.Surface'

const List = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.List> & {
    viewportRef?: React.Ref<HTMLDivElement>
    /** Maximum height of the scrollable area. */
    maxHeight?: string | number
    /** Whether to show gradient fade at scroll edges. */
    withScrollFade?: boolean
  }
>(
  (
    {
      className,
      viewportRef,
      maxHeight = 342,
      withScrollFade = true,
      ...props
    },
    ref,
  ) => (
    <ScrollArea.Root>
      <ScrollArea.Viewport
        ref={viewportRef}
        className={scrollAreaViewportVariants({ withScrollFade })}
        style={{
          maxHeight:
            typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight,
        }}
      >
        <Primitive.List
          ref={ref}
          className={withClassName(listVariants(), className)}
          render={<ScrollArea.Content />}
          {...props}
        />
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar
        orientation="vertical"
        className={scrollAreaScrollbarVariants()}
      >
        <ScrollArea.Thumb className={scrollAreaThumbVariants()} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  ),
)
List.displayName = 'Combobox.List'

const Item = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Item>
>(({ className, ...props }, ref) => (
  <Primitive.Item
    ref={ref}
    className={withClassName(itemVariants(), className)}
    {...props}
  />
))
Item.displayName = 'Combobox.Item'

const ItemIndicator = forwardRef<
  HTMLSpanElement,
  React.ComponentProps<typeof Primitive.ItemIndicator>
>(({ className, children, ...props }, ref) => (
  <Primitive.ItemIndicator
    ref={ref}
    keepMounted
    className={withClassName(
      'size-4 flex items-center justify-center shrink-0 text-transparent data-[selected]:text-primary/75 data-[selected]:data-[highlighted]:text-primary',
      className,
    )}
    {...props}
  >
    {children ?? <CheckIcon className="size-5 shrink-0" />}
  </Primitive.ItemIndicator>
))
ItemIndicator.displayName = 'Combobox.ItemIndicator'

const ItemLabel = Primitive.ItemLabel

const Separator = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Separator>
>(({ className, ...props }, ref) => (
  <Primitive.Separator
    ref={ref}
    className={withClassName('h-px w-full bg-border my-1', className)}
    {...props}
  />
))
Separator.displayName = 'Combobox.Separator'

const Group = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.Group>
>(({ className, ...props }, ref) => (
  <Primitive.Group
    ref={ref}
    className={withClassName(
      'data-first:[&_[bazzaui-combobox-group-label]]:mt-1',
      className,
    )}
    {...props}
  />
))
Group.displayName = 'Combobox.Group'

const GroupLabel = forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Primitive.GroupLabel>
>(({ className, ...props }, ref) => (
  <Primitive.GroupLabel
    ref={ref}
    className={withClassName(
      ['mt-3 mb-1', 'text-xs font-medium text-muted-foreground px-4'],
      className,
    )}
    {...props}
  />
))
GroupLabel.displayName = 'Combobox.GroupLabel'

const Empty = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Primitive.Empty>, 'children'> & {
    children?: React.ReactNode
  }
>(({ className, children, ...props }, ref) => (
  <Primitive.Empty
    ref={ref}
    className={withClassName(
      'flex items-center justify-center h-10 text-muted-foreground text-sm',
      className,
    )}
    {...props}
  >
    {children ?? 'No matching options.'}
  </Primitive.Empty>
))
Empty.displayName = 'Combobox.Empty'

const Arrow = Primitive.Arrow

const Backdrop = Primitive.Backdrop

const ScrollUpArrow = Primitive.ScrollUpArrow

const ScrollDownArrow = Primitive.ScrollDownArrow

// ============================================================================
// Compound Export
// ============================================================================

export const Combobox = {
  Root,
  InputWrapper,
  Input,
  Clear,
  Icon,
  Portal,
  Positioner,
  Popup,
  Surface,
  List,
  Item,
  ItemIndicator,
  ItemLabel,
  Separator,
  Group,
  GroupLabel,
  Empty,
  Arrow,
  Backdrop,
  ScrollUpArrow,
  ScrollDownArrow,
  defineNodes: Primitive.defineNodes,
  useComboboxPositionerContext: Primitive.useComboboxPositionerContext,
}

// Re-export CheckIcon for convenience
export { CheckIcon }
