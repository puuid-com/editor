import {
  IconChevronDown,
  IconChevronRight,
  IconDots,
} from '@tabler/icons-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { ToolbarButton } from './ToolbarButton'
import type { Point } from './ui-store'
import { Button } from '#/components/ui/button'
import { CollapsibleTrigger } from '#/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { useActiveProfile, useFormatSettings } from '#/hooks/use-profiles'
import { fileTypeOf } from '#/lib/file-types'
import {
  hideFileType,
  setFormatSetting,
  showFileType,
} from '#/lib/store/profiles'
import { cn } from '#/lib/utils'
import { rowButtonClass, rowClass } from './explorer-rows'
import { m } from '#/paraglide/messages'

// Pieces every workspace of the explorer shares: the browser's own and each
// folder opened from disk.

/** The "…" menu: on wide screens it shows on hover or focus, in its own space. */
const rowMenuClass =
  'shrink-0 hover:bg-foreground/10 aria-expanded:bg-foreground/10 md:opacity-0 md:group-focus-within/row:opacity-100 md:group-hover/row:opacity-100 md:aria-expanded:opacity-100 dark:hover:bg-foreground/10'
/** Other row buttons take the count's place on hover, on focus or while the menu is open. */
const rowActionClass =
  'shrink-0 hover:bg-foreground/10 md:hidden md:group-focus-within/row:inline-flex md:group-hover/row:inline-flex md:group-has-[[aria-haspopup=menu][aria-expanded=true]]/row:inline-flex dark:hover:bg-foreground/10'

/** An icon button at the end of a row, such as "New file" on a workspace. */
export function RowAction({
  label,
  hint,
  onClick,
  children,
}: {
  label: string
  /** Where it acts, such as "In Browser". */
  hint: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <ToolbarButton
      label={label}
      hint={hint}
      className={rowActionClass}
      onClick={onClick}
    >
      {children}
    </ToolbarButton>
  )
}

/**
 * The "…" menu at the end of a row. `useRowContextMenus` also opens it from a
 * right-click on the row, at the pointer.
 */
export function RowMenu({
  label,
  open,
  at,
  onOpenChange,
  children,
}: {
  label: string
  open?: boolean
  /** Where a right-click opened it, or null when its button did. */
  at?: Point | null
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <DropdownMenu open={at ? false : open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <ToolbarButton
            ref={buttonRef}
            label={label}
            className={cn(rowMenuClass, 'mr-1')}
            // Stays in sight, and marks the row, while the menu is elsewhere.
            {...(at && { 'aria-expanded': true })}
          >
            <IconDots />
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{children}</DropdownMenuContent>
      </DropdownMenu>
      {at && (
        <DropdownMenu open onOpenChange={onOpenChange}>
          <DropdownMenuTrigger asChild>
            <span
              aria-hidden
              style={{ position: 'fixed', left: at.x, top: at.y }}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            sideOffset={2}
            aria-label={label}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              buttonRef.current?.focus()
            }}
          >
            {children}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}

/**
 * The one open menu of a list of rows. Right-clicking a row opens its menu at
 * the pointer, in place of the browser's own.
 */
export function useRowContextMenus() {
  const [shown, setShown] = useState<{ id: string; at: Point | null } | null>(
    null,
  )
  return {
    menu: (id: string) => ({
      open: shown?.id === id,
      at: shown?.id === id ? shown.at : null,
      onOpenChange: (open: boolean) => setShown(open ? { id, at: null } : null),
    }),
    onContextMenu: (id: string) => (event: React.MouseEvent) => {
      event.preventDefault()
      setShown({ id, at: { x: event.clientX, y: event.clientY } })
    },
  }
}

/** The extensions the active profile leaves out of the explorer. */
export function useHiddenTypes() {
  return useFormatSettings().hiddenTypes
}

/** A file menu's "Hide .ext files", for names that have an extension. */
export function HideTypeItem({ name }: { name: string }) {
  const type = fileTypeOf(name)
  if (!type) return null
  return (
    <DropdownMenuItem onSelect={() => hideFileType(type)}>
      {m.explorer_hide_type({ type })}
    </DropdownMenuItem>
  )
}

/** A workspace menu's list of hidden types, each to show again. */
export function HiddenTypesMenu() {
  const profile = useActiveProfile()
  const hidden = useHiddenTypes()
  if (!hidden.length) return null
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {m.explorer_hidden_types()}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
        {profile && (
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {m.explorer_hidden_types_hint({ name: profile.name })}
          </DropdownMenuLabel>
        )}
        {hidden.map((type) => (
          <DropdownMenuItem key={type} onSelect={() => showFileType(type)}>
            {m.explorer_show_type({ type })}
          </DropdownMenuItem>
        ))}
        {hidden.length > 1 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => setFormatSetting('hiddenTypes', [])}
            >
              {m.explorer_show_all_types()}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

/** A workspace's file count, which gives way to its buttons on hover. */
export function RowCount({ count }: { count: number }) {
  return (
    <span className="mr-1 shrink-0 px-1 text-xs text-muted-foreground tabular-nums md:group-focus-within/row:hidden md:group-hover/row:hidden md:group-has-[[aria-haspopup=menu][aria-expanded=true]]/row:hidden">
      {count}
    </span>
  )
}

/**
 * The top row of a workspace, inside its `Collapsible`: its own icon and
 * name, then anything it needs, such as a count or a reconnect button.
 */
export function WorkspaceHeader({
  icon,
  name,
  title,
  open,
  children,
}: {
  icon: ReactNode
  name: string
  title: string
  open: boolean
  children?: ReactNode
}) {
  return (
    <div className={cn(rowClass, 'text-foreground')}>
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          title={title}
          className={cn(rowButtonClass, 'font-medium')}
        >
          {open ? <IconChevronDown /> : <IconChevronRight />}
          {icon}
          <span className="truncate">{name}</span>
          <span className="sr-only">{`, ${title}`}</span>
        </Button>
      </CollapsibleTrigger>
      {children}
    </div>
  )
}
