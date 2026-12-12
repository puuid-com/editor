import { IconAdjustmentsHorizontal, IconLink } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'

import { SettingsPopover } from './settings-popover'
import { Button } from '#/components/ui/button'
import { DEFAULT_SETTINGS, dpiFor } from '#/lib/zpl/settings'
import { m } from '#/paraglide/messages'
import { selectFile, zplStore, setSyncZoom, zplCandidates } from './store'

/** The bottom bar's ZPL entries: the label's size and density, and zoom sync across panes. */
export function ZplStatusControls({ fileId }: { fileId: string }) {
  const syncZoom = useSelector(zplStore, (s) => s.syncZoom)
  const files = useSelector(zplStore, (s) => s.files)
  const settings = useSelector(
    zplStore,
    (s) => selectFile(s, fileId)?.settings ?? DEFAULT_SETTINGS,
  )
  // Syncing zoom needs a second ZPL file.
  const alone = zplCandidates({ files }, fileId).length === 0

  return (
    <>
      <SettingsPopover panelId={fileId}>
        <Button
          variant="ghost"
          size="xs"
          aria-label={m.zpl_settings()}
          className="gap-1 px-1.5 text-[11px] font-normal tabular-nums max-md:h-11"
        >
          <IconAdjustmentsHorizontal />
          {m.zpl_settings_summary({
            width: settings.widthIn,
            height: settings.heightIn,
            dpi: dpiFor(settings.dpmm),
          })}
        </Button>
      </SettingsPopover>
      {!alone && (
        <Button
          variant="ghost"
          size="xs"
          aria-pressed={syncZoom}
          onClick={() => setSyncZoom(!syncZoom)}
          className="gap-1 px-1.5 text-[11px] font-normal aria-pressed:text-foreground max-md:h-11"
        >
          <IconLink />
          {m.zpl_sync_zoom()}
        </Button>
      )}
    </>
  )
}
