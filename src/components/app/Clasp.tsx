import {
  IconArrowsExchange,
  IconChevronDown,
  IconFold,
  IconGitCompare,
  IconLayoutColumns,
  IconLayoutRows,
  IconLink,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'

import { mergePane, swapPair, turnPair } from './panes'
import { claspClass, compareFiles } from './seam'
import { ToolbarButton } from './ToolbarButton'
import { editorPrefs } from '#/components/editor/word-wrap'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { useFileKind } from '#/hooks/use-files'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { FilePaneGroup, PaneSeam } from '#/lib/store/pane-layout'

function setSyncScroll(syncScroll: boolean) {
  editorPrefs.setState((s) => ({ ...s, syncScroll }))
}

/**
 * What two files on screen share, on the gap between them: comparing them,
 * scrolling them together, and how they sit next to each other.
 */
export function Clasp({
  direction,
  a,
  b,
  compact,
  className,
}: {
  direction: PaneSeam['direction']
  /** The pane on the left, or above. */
  a: FilePaneGroup
  /** The pane on the right, or below. */
  b: FilePaneGroup
  compact: boolean
  className?: string
}) {
  const fileA = useFileKind(a.activeId)
  const fileB = useFileKind(b.activeId)
  const sync = useSelector(editorPrefs, (s) => s.syncScroll)
  if (!fileA || !fileB) return null
  const names = { a: fileA.name, b: fileB.name }
  const row = direction === 'row'
  return (
    <div
      role="toolbar"
      aria-label={m.seam_label(names)}
      className={cn(claspClass, className)}
    >
      <ToolbarButton
        label={m.seam_compare()}
        hint={m.seam_compare_hint(names)}
        size="xs"
        disabled={fileA.image || fileB.image}
        className={cn('text-[11px]', compact ? 'px-0' : 'pr-2.5 pl-2')}
        onClick={() => compareFiles(a.activeId, b.activeId)}
      >
        <IconGitCompare className="size-3.5" />
        {!compact && m.seam_compare()}
      </ToolbarButton>
      {!compact && (
        <ToolbarButton
          label={m.pane_sync_scroll()}
          hint={m.seam_scroll_hint()}
          aria-pressed={sync}
          className="aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:bg-foreground/85"
          onClick={() => setSyncScroll(!sync)}
        >
          <IconLink className="size-3.5" />
        </ToolbarButton>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ToolbarButton
            label={m.seam_more(names)}
            className="text-muted-foreground"
          >
            <IconChevronDown />
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-52">
          <DropdownMenuItem onSelect={() => swapPair(a.id, b.id)}>
            <IconArrowsExchange className={row ? undefined : 'rotate-90'} />
            {m.seam_swap()}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => turnPair(a.id, b.id, row ? 'column' : 'row')}
          >
            {row ? <IconLayoutRows /> : <IconLayoutColumns />}
            {row ? m.seam_stack() : m.pane_side_by_side()}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => mergePane(b.id, a.id)}>
            <IconFold className={row ? 'rotate-90' : undefined} />
            {m.seam_merge()}
          </DropdownMenuItem>
          {compact && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={sync}
                onCheckedChange={setSyncScroll}
              >
                {m.pane_sync_scroll()}
              </DropdownMenuCheckboxItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
