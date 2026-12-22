import { useSelector } from '@tanstack/react-store'

import { editorPrefs, setPanelSide } from '#/components/editor/word-wrap'
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '#/components/ui/dropdown-menu'
import { PANEL_SIDES } from '#/lib/panel-side'
import { panelSideLabel } from './panel-side-label'
import type { PanelSide } from '#/lib/panel-side'

/** The places the side panel can sit, as a dropdown menu's radio items. */
export function PanelSideItems() {
  const side = useSelector(editorPrefs, (s) => s.panelSide)
  return (
    <DropdownMenuRadioGroup
      value={side}
      onValueChange={(value) => setPanelSide(value as PanelSide)}
    >
      {PANEL_SIDES.map((option) => (
        <DropdownMenuRadioItem key={option} value={option}>
          {panelSideLabel(option)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}

/**
 * A side panel: what it shows. Where it sits and whether it's open are set
 * from the file's bar and its card, so it needs no bar of its own.
 */
export function PanelFrame({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="flex h-full min-h-0 flex-col overflow-hidden"
    >
      {children}
    </section>
  )
}
