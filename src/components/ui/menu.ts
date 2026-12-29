// The one look of a menu, wherever it opens from: a dropdown, a right-click or
// a select. Each takes its classes from here, so they can't drift apart.

/** The sheet a menu or submenu floats on. */
export const menuClass =
  'z-50 rounded-lg bg-popover p-1 text-popover-foreground elevated duration-75 data-open:animate-in data-open:fade-in-0'

/** A choice: 13px and 32px tall, 44px under a finger, with a grey icon. */
export const menuItemClass =
  "relative flex touch cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-[13px] outline-hidden md:min-h-8 select-none focus:bg-muted focus:text-foreground data-inset:pl-8 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[svg]:text-muted-foreground"

/** A choice that can't be taken back. */
export const menuDangerClass =
  'data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:*:[svg]:text-destructive'

/** A choice that shows a check at its end. */
export const menuCheckClass = 'pr-8'

/** The heading of a group of choices. */
export const menuLabelClass =
  'px-2 py-1.5 text-xs text-muted-foreground data-inset:pl-8'

/** The line between two groups, with the sheet's own padding on each side. */
export const menuSeparatorClass = '-mx-1 my-1 h-px bg-border'
