'use client'

import * as React from 'react'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '#/lib/utils'
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'

import { toggleVariants } from '#/components/ui/toggle'

/**
 * `segmented` picks one of a few: a grey track with the choice raised on it.
 * It is the only look for that, so it always reads as a switch.
 */
type ToggleGroupVariant =
  | VariantProps<typeof toggleVariants>['variant']
  | 'segmented'

type ToggleGroupStyle = {
  size?: VariantProps<typeof toggleVariants>['size']
  variant?: ToggleGroupVariant
}

const trackClass =
  'h-7 touch items-stretch rounded-md bg-foreground/5 p-0.5 dark:bg-foreground/7'
// A tooltip on an item takes over `data-state`; `aria-checked` stays right.
const segmentClass =
  'h-auto min-w-0 rounded-sm px-2 text-muted-foreground hover:bg-transparent hover:text-foreground aria-checked:bg-background aria-checked:text-foreground aria-checked:raised data-[state=on]:bg-background dark:aria-checked:bg-foreground/14 dark:data-[state=on]:bg-foreground/14'

const ToggleGroupContext = React.createContext<
  ToggleGroupStyle & {
    spacing?: number
    orientation?: 'horizontal' | 'vertical'
  }
>({
  size: 'default',
  variant: 'default',
  spacing: 2,
  orientation: 'horizontal',
})

function ToggleGroup({
  className,
  variant,
  size,
  spacing: givenSpacing,
  orientation = 'horizontal',
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  ToggleGroupStyle & {
    spacing?: number
    orientation?: 'horizontal' | 'vertical'
  }) {
  const spacing = givenSpacing ?? (variant === 'segmented' ? 0.5 : 2)
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      data-orientation={orientation}
      style={{ '--gap': spacing } as React.CSSProperties}
      className={cn(
        'group/toggle-group flex w-fit flex-row items-center gap-[--spacing(var(--gap))] rounded-md data-vertical:flex-col data-vertical:items-stretch',
        variant === 'segmented' && trackClass,
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider
        value={{ variant, size, spacing, orientation }}
      >
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({
  className,
  children,
  variant = 'default',
  size = 'default',
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext)
  const look = context.variant || variant
  const segmented = look === 'segmented'

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={look}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        'shrink-0 group-data-[spacing=0]/toggle-group:rounded-none group-data-[spacing=0]/toggle-group:px-2 focus:z-10 focus-visible:z-10 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-end]:pr-1.5 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-start]:pl-1.5 group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-md group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-md group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-md group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-md group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t',
        toggleVariants({
          variant: segmented ? 'default' : look,
          size: context.size || size,
        }),
        segmented && segmentClass,
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
