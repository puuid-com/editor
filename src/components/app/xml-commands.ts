import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsExchange,
  IconArrowsMaximize,
  IconCode,
  IconCodeMinus,
  IconCopyPlus,
  IconEraser,
  IconLetterCase,
  IconMessageMinus,
  IconMessagePlus,
  IconMinus,
  IconPencil,
  IconPlus,
  IconReplace,
  IconSelectAll,
  IconTagMinus,
  IconTagPlus,
  IconTrash,
  IconZoomCode,
} from '@tabler/icons-react'

import { xmlName } from '#/lib/xml/namespaces'
import { readPrefix } from '#/lib/xml/prefixes'
import { m } from '#/paraglide/messages'
import type { XmlAction } from '#/components/editor/xml-commands'

export const fields = {
  tag: m.xml_field_tag,
  attr: m.xml_field_attr,
  value: m.xml_field_value,
  oldPrefix: m.xml_field_oldPrefix,
  newPrefix: m.xml_field_newPrefix,
  prefix: m.xml_field_prefix,
  uri: m.xml_field_uri,
}

type Field = keyof typeof fields

interface XmlCommand {
  action: XmlAction
  label: () => string
  icon: typeof IconCode
  fields: Field[]
}

export interface XmlPrompt {
  command: XmlCommand
  args: string[]
}

export const xmlCommands: XmlCommand[] = [
  {
    action: 'expand',
    label: m.xml_cmd_expand,
    icon: IconArrowsMaximize,
    fields: [],
  },
  { action: 'inner', label: m.xml_cmd_inner, icon: IconCode, fields: [] },
  {
    action: 'select',
    label: m.xml_cmd_select,
    icon: IconSelectAll,
    fields: [],
  },
  {
    action: 'jump',
    label: m.xml_cmd_jump,
    icon: IconArrowsExchange,
    fields: [],
  },
  {
    action: 'rename',
    label: m.xml_cmd_rename,
    icon: IconPencil,
    fields: ['tag'],
  },
  { action: 'case', label: m.xml_cmd_case, icon: IconLetterCase, fields: [] },
  { action: 'wrap', label: m.xml_cmd_wrap, icon: IconCode, fields: ['tag'] },
  {
    action: 'unwrap',
    label: m.xml_cmd_unwrap,
    icon: IconCodeMinus,
    fields: [],
  },
  { action: 'toggle', label: m.xml_cmd_toggle, icon: IconCode, fields: [] },
  {
    action: 'duplicate',
    label: m.xml_cmd_duplicate,
    icon: IconCopyPlus,
    fields: [],
  },
  { action: 'up', label: m.xml_cmd_up, icon: IconArrowUp, fields: [] },
  { action: 'down', label: m.xml_cmd_down, icon: IconArrowDown, fields: [] },
  {
    action: 'comment',
    label: m.xml_cmd_comment,
    icon: IconMessagePlus,
    fields: [],
  },
  {
    action: 'uncomment',
    label: m.xml_cmd_uncomment,
    icon: IconMessageMinus,
    fields: [],
  },
  {
    action: 'replace',
    label: m.xml_cmd_replace,
    icon: IconReplace,
    fields: ['oldPrefix', 'newPrefix'],
  },
  {
    action: 'declare',
    label: m.xml_cmd_declare,
    icon: IconTagPlus,
    fields: ['prefix', 'uri'],
  },
  {
    action: 'missing',
    label: m.xml_cmd_missing,
    icon: IconZoomCode,
    fields: [],
  },
  { action: 'unused', label: m.xml_cmd_unused, icon: IconTagMinus, fields: [] },
  {
    action: 'addAttr',
    label: m.xml_cmd_addAttr,
    icon: IconPlus,
    fields: ['attr', 'value'],
  },
  {
    action: 'removeAttr',
    label: m.xml_cmd_removeAttr,
    icon: IconMinus,
    fields: ['attr'],
  },
  { action: 'clear', label: m.xml_cmd_clear, icon: IconEraser, fields: [] },
  { action: 'prune', label: m.xml_cmd_prune, icon: IconTrash, fields: [] },
  {
    action: 'toChildren',
    label: m.xml_cmd_toChildren,
    icon: IconArrowsExchange,
    fields: [],
  },
  {
    action: 'toAttrs',
    label: m.xml_cmd_toAttrs,
    icon: IconArrowsExchange,
    fields: [],
  },
]
export function readArgument(field: Field, input: string) {
  const name = input.trim()
  switch (field) {
    case 'tag':
    case 'attr':
      return xmlName(name) ? name : null
    case 'value':
      return input
    case 'uri':
      return name && !/\s/.test(name) ? name : null
    case 'prefix':
      return readPrefix(name) === 'xml' ? null : readPrefix(name)
    default:
      return readPrefix(name)
  }
}
