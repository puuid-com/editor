import {
  SettingGroup,
  SettingRow,
  SettingSwitch,
  settingRowClass,
} from './setting-rows'
import { ShortcutKeys } from './ShortcutKeys'
import { SortOrderEditor } from './SortOrderEditor'
import { Separator } from '#/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { shortcuts } from '#/lib/shortcuts'
import { useFormatSettings } from '#/hooks/use-profiles'
import { setFormatSetting } from '#/lib/store/profiles'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { SortOrder } from '#/lib/xml/format'

const SHORTEN_AT = [80, 200, 500, 1000]

/**
 * Format settings, shown in the settings tab. Plain files
 * (SQL, Markdown) only get format on save: the rest shape XML and JSON.
 */
export function FormatOptions({ structured }: { structured: boolean }) {
  const settings = useFormatSettings()

  return (
    <>
      <SettingGroup>
        <SettingSwitch
          id="format-on-save"
          checked={settings.formatOnSave}
          onCheckedChange={(v) => setFormatSetting('formatOnSave', v)}
        >
          {m.format_on_save()}
          <ShortcutKeys shortcut={shortcuts.save} />
        </SettingSwitch>
        {structured && <StructuredSwitches />}
      </SettingGroup>
      {structured && <SortOptions />}
    </>
  )
}

function StructuredSwitches() {
  const settings = useFormatSettings()
  return (
    <>
      <SettingSwitch
        id="format-remove-empty-lines"
        checked={settings.removeEmptyLines}
        onCheckedChange={(v) => setFormatSetting('removeEmptyLines', v)}
      >
        {m.format_remove_empty_lines()}
      </SettingSwitch>
      <SettingSwitch
        id="format-join-lines"
        checked={settings.joinLines}
        onCheckedChange={(v) => setFormatSetting('joinLines', v)}
      >
        {m.format_join_lines()}
      </SettingSwitch>
      <SettingSwitch
        id="format-trim-vars"
        checked={settings.trimVars}
        onCheckedChange={(v) => setFormatSetting('trimVars', v)}
      >
        {m.format_trim_vars()}
      </SettingSwitch>
      <SettingSwitch
        id="format-hide-soap-namespaces"
        checked={settings.hideSoapNamespaces}
        onCheckedChange={(v) => setFormatSetting('hideSoapNamespaces', v)}
      >
        {m.format_hide_soap_namespaces()}
      </SettingSwitch>
      <SettingSwitch
        id="format-shorten-soap-urls"
        checked={settings.shortenSoapUrls}
        onCheckedChange={(v) => setFormatSetting('shortenSoapUrls', v)}
      >
        {m.format_shorten_soap_urls()}
      </SettingSwitch>
      <SettingSwitch
        id="format-highlighted-first"
        checked={settings.highlightedFirst}
        onCheckedChange={(v) => setFormatSetting('highlightedFirst', v)}
      >
        {m.format_highlighted_first()}
      </SettingSwitch>
      <SettingSwitch
        id="format-shorten-values"
        checked={settings.shortenValues}
        onCheckedChange={(v) => setFormatSetting('shortenValues', v)}
      >
        {m.format_shorten_values()}
      </SettingSwitch>
      {settings.shortenValues && (
        <div className={cn(settingRowClass, 'justify-end gap-2')}>
          <span>{m.format_shorten_at()}</span>
          <ToggleGroup
            type="single"
            variant="segmented"
            aria-label={m.format_shorten_at()}
            value={String(settings.shortenAt)}
            onValueChange={(v) => {
              if (v) setFormatSetting('shortenAt', Number(v))
            }}
          >
            {SHORTEN_AT.map((length) => (
              <ToggleGroupItem
                key={length}
                value={String(length)}
                className="tabular-nums"
              >
                {length}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span>{m.format_shorten_chars()}</span>
        </div>
      )}
    </>
  )
}

function SortOptions() {
  const settings = useFormatSettings()
  return (
    <>
      <Separator />
      <SettingGroup>
        <SettingRow label={m.format_sort()}>
          <ToggleGroup
            type="single"
            variant="segmented"
            aria-label={m.format_sort()}
            value={settings.sort}
            onValueChange={(v) => {
              if (v) setFormatSetting('sort', v as SortOrder)
            }}
          >
            <ToggleGroupItem value="none">
              {m.format_sort_none()}
            </ToggleGroupItem>
            <ToggleGroupItem value="asc">{m.format_sort_asc()}</ToggleGroupItem>
            <ToggleGroupItem value="desc">
              {m.format_sort_desc()}
            </ToggleGroupItem>
            <ToggleGroupItem value="custom">
              {m.format_sort_custom()}
            </ToggleGroupItem>
          </ToggleGroup>
        </SettingRow>
      </SettingGroup>
      {settings.sort === 'custom' && (
        <SortOrderEditor order={settings.customOrder} />
      )}
    </>
  )
}
