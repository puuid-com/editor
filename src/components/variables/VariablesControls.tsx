import { IconTrash } from '@tabler/icons-react'
import { useForm } from '@tanstack/react-form'
import { useSelector } from '@tanstack/react-store'
import { useMemo } from 'react'

import {
  activeVars,
  editorStore,
  getText,
} from '#/components/editor/editor-store'
import { SettingNote, settingRowClass } from '#/components/app/setting-rows'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Separator } from '#/components/ui/separator'
import { useVariables } from '#/hooks/use-variables'
import {
  isVariableName,
  removeVariable,
  setVariable,
  updateVariableValue,
} from '#/lib/store/variables'
import { findVars } from '#/lib/xml/vars'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { Variable } from '#/lib/store/variables'

/** Variable values of the active profile, shown in the settings tab. */
export function VariablesList() {
  const variables = useVariables()

  return (
    <>
      <SettingNote>{m.variables_description()}</SettingNote>
      <Separator />
      {variables.length > 0 ? (
        <ul className="flex flex-col py-1">
          {variables.map((variable) => (
            <VariableRow key={variable.id} variable={variable} />
          ))}
        </ul>
      ) : (
        <SettingNote>{m.variables_empty()}</SettingNote>
      )}
      <Separator />
      <AddVariableForm existing={variables.map((v) => v.name)} />
    </>
  )
}

function VariableRow({ variable }: { variable: Variable }) {
  const { name } = variable
  return (
    <li className={cn(settingRowClass, 'gap-2')}>
      <span className="w-28 shrink-0 truncate" title={name}>
        {name}
      </span>
      <Input
        aria-label={m.variables_value_for({ name })}
        className="h-7 flex-1"
        value={variable.value}
        onChange={(e) => updateVariableValue(variable.id, e.target.value)}
      />
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={m.variables_remove({ name })}
        onClick={() => removeVariable(variable.id)}
      >
        <IconTrash />
      </Button>
    </li>
  )
}

/** Plain variables used in the open file and not set yet, as suggestions. */
function useSuggestedNames(existing: Array<string>) {
  const revision = useSelector(editorStore, (s) => s.revision)
  return useMemo(() => {
    void revision
    const taken = new Set(existing)
    const names = activeVars() ? findVars(getText()).map((v) => v.name) : []
    return [...new Set(names)].filter(
      (name) => isVariableName(name) && !taken.has(name),
    )
  }, [revision, existing])
}

function AddVariableForm({ existing }: { existing: Array<string> }) {
  const suggestions = useSuggestedNames(existing)
  const form = useForm({
    defaultValues: { name: '', value: '' },
    onSubmit: ({ value, formApi }) => {
      const name = value.name.trim()
      if (!isVariableName(name)) return
      return setVariable(name, value.value)?.isPersisted.promise.then(
        () => formApi.reset(),
        () => {
          // Keep the entered value when the workspace reports a save error.
        },
      )
    },
  })

  return (
    <form
      className="flex items-center gap-2 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="name">
        {(field) => (
          <Input
            list="variable-name-suggestions"
            aria-label={m.variables_name()}
            placeholder={m.variables_name()}
            className="h-7 w-28 shrink-0"
            value={field.state.value}
            aria-invalid={
              field.state.value.trim() !== '' &&
              !isVariableName(field.state.value.trim())
            }
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <datalist id="variable-name-suggestions">
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <form.Field name="value">
        {(field) => (
          <Input
            aria-label={m.variables_value()}
            placeholder={m.variables_value()}
            className="h-7 flex-1"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <form.Subscribe
        selector={(s) =>
          !s.isSubmitting && isVariableName(s.values.name.trim())
        }
      >
        {(canSubmit) => (
          <Button type="submit" size="sm" disabled={!canSubmit}>
            {m.variables_add()}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
