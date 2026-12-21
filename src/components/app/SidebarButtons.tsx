import {
  IconArchive,
  IconDeviceDesktopDown,
  IconKeyboard,
  IconSettings,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'

import { openSettings } from './settings-tab'
import { ToolbarButton } from './ToolbarButton'
import { setArchiveOpen, setShortcutsOpen } from './ui-store'
import { Button } from '#/components/ui/button'
import { installApp, installStore } from '#/lib/install'
import { m } from '#/paraglide/messages'

// The sidebar footer's buttons. What they open loads the first time it shows.

/** Opens the list of recently deleted files. */
export function ArchiveButton() {
  return (
    <ToolbarButton
      label={m.archive_title()}
      size="icon-sm"
      className="text-muted-foreground"
      onClick={() => setArchiveOpen(true)}
    >
      <IconArchive />
    </ToolbarButton>
  )
}

/** Opens the settings tab. */
export function SettingsButton() {
  return (
    <ToolbarButton
      label={m.editor_settings()}
      size="icon-sm"
      className="text-muted-foreground"
      onClick={() => openSettings()}
    >
      <IconSettings />
    </ToolbarButton>
  )
}

/** Installs the editor as an app, while Chrome or Edge offers to. */
export function InstallButton() {
  const canInstall = useSelector(installStore, (prompt) => !!prompt)
  if (!canInstall) return null
  return (
    <Button
      variant="ghost"
      size="sm"
      title={m.app_install_hint()}
      className="gap-1.5 px-2 text-muted-foreground max-md:h-11"
      onClick={installApp}
    >
      <IconDeviceDesktopDown />
      <span className="group-data-[collapsible=icon]:sr-only">
        {m.app_install()}
      </span>
    </Button>
  )
}

/** Opens the list of every keyboard shortcut. */
export function ShortcutsButton() {
  return (
    <ToolbarButton
      label={m.shortcuts_title()}
      size="icon-sm"
      className="text-muted-foreground"
      onClick={() => setShortcutsOpen(true)}
    >
      <IconKeyboard />
    </ToolbarButton>
  )
}
