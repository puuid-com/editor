import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { cn } from '#/lib/utils'

// The rows of a settings card: what a setting is on the left, what changes it
// on the right, 12px from the edges.

/** A row's height and insets, for the rows that aren't a `SettingRow`. */
export const settingRowClass =
  'flex touch items-center justify-between gap-4 px-3 py-1 md:min-h-9'

/** Rows that belong together, between two lines of the card. */
export function SettingGroup({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col py-1', className)} {...props} />
}

/** A setting with its control, which wraps under the name when both don't fit. */
export function SettingRow({
  label,
  children,
}: {
  label: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className={cn(settingRowClass, 'flex-wrap gap-y-1 *:last:ml-auto')}>
      <span>{label}</span>
      {children}
    </div>
  )
}

/** A setting that is on or off. The whole row flips it. */
export function SettingSwitch({
  id,
  checked,
  onCheckedChange,
  children,
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <Label
      htmlFor={id}
      className={cn(settingRowClass, 'leading-normal hover:bg-muted')}
    >
      <span className="flex items-center gap-2">{children}</span>
      <Switch
        id={id}
        size="sm"
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </Label>
  )
}

/** What a card is for, or that it has nothing yet. */
export function SettingNote(props: React.ComponentProps<'p'>) {
  return <p className="px-3 py-2.5 text-muted-foreground" {...props} />
}
