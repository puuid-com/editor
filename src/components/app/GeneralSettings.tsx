import { useSelector } from '@tanstack/react-store'

import { SettingGroup, SettingRow, SettingSwitch } from './setting-rows'
import { ShortcutKeys } from './ShortcutKeys'
import { setCodeFont, setCodeSize } from '#/components/editor/code-font'
import { panelSideLabel } from './panel-side-label'
import {
  editorPrefs,
  setPanelSide,
  setSidebarRight,
  setWordWrapPref,
} from '#/components/editor/word-wrap'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Separator } from '#/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useDarkMode } from '#/hooks/use-dark-mode'
import { codeFonts, codeSizes, fontFace } from '#/lib/code-font'
import type { CodeFontId, CodeSize } from '#/lib/code-font'
import { PANEL_SIDES } from '#/lib/panel-side'
import type { PanelSide } from '#/lib/panel-side'
import { shortcuts } from '#/lib/shortcuts'
import { isDark, toggleTheme } from '#/lib/theme'
import { m } from '#/paraglide/messages'

/** Settings for every file and profile: theme, wrap, sidebar side, side panel position, font, text size. */
export function GeneralSettings() {
  const dark = useDarkMode()
  const prefs = useSelector(editorPrefs, (s) => s)

  return (
    <>
      <SettingGroup>
        <SettingSwitch
          id="settings-dark-theme"
          checked={dark}
          onCheckedChange={(on) => {
            if (on !== isDark()) toggleTheme()
          }}
        >
          {m.settings_dark_theme()}
        </SettingSwitch>
        <SettingSwitch
          id="settings-word-wrap"
          checked={prefs.wordWrap}
          onCheckedChange={setWordWrapPref}
        >
          {m.settings_word_wrap()}
          <ShortcutKeys shortcut={shortcuts.wordWrap} />
        </SettingSwitch>
        <SettingSwitch
          id="settings-sidebar-right"
          checked={prefs.sidebarRight}
          onCheckedChange={setSidebarRight}
        >
          {m.settings_sidebar_right()}
        </SettingSwitch>
      </SettingGroup>
      <Separator />
      <SettingGroup>
        <SettingRow label={m.panel_position()}>
          <Select
            value={prefs.panelSide}
            onValueChange={(side) => setPanelSide(side as PanelSide)}
          >
            <SelectTrigger size="sm" className="w-44 touch">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PANEL_SIDES.map((side) => (
                <SelectItem key={side} value={side}>
                  {panelSideLabel(side)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label={m.code_font()}>
          <Select
            value={prefs.codeFont}
            onValueChange={(id) => void setCodeFont(id as CodeFontId)}
          >
            <SelectTrigger size="sm" className="w-44 touch">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {codeFonts.map((font) => (
                <SelectItem
                  key={font.id}
                  value={font.id}
                  style={{ fontFamily: fontFace(font) }}
                >
                  {font.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label={m.code_size()}>
          <ToggleGroup
            type="single"
            variant="segmented"
            aria-label={m.code_size()}
            value={String(prefs.codeSize)}
            onValueChange={(value) => {
              if (value) setCodeSize(Number(value) as CodeSize)
            }}
          >
            {codeSizes.map((size) => (
              <ToggleGroupItem
                key={size}
                value={String(size)}
                className="tabular-nums"
              >
                {size}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </SettingRow>
      </SettingGroup>
    </>
  )
}
