import { createDiskEntry } from './disk-workspace'
import type { NameRequest } from './NameDialog'
import type { EntryKind } from '#/lib/disk-tree'
import { noteName } from '#/lib/obsidian'
import type { Vault } from '#/lib/obsidian'
import type { DiskRoot } from '#/lib/store/disk'
import { m } from '#/paraglide/messages'

/** The name dialog for a new file or folder in the folder at `parent` of `root`. */
export function newDiskEntry(
  root: DiskRoot,
  vault: Vault | null,
  parent: string,
  kind: EntryKind,
  onCreated: () => Promise<void>,
): NameRequest {
  const untitled = vault ? m.file_untitled_md() : m.file_untitled()
  return {
    key: `new:${kind}:${root.id}/${parent}`,
    title: kind === 'file' ? m.file_new() : m.explorer_new_folder(),
    name: kind === 'directory' ? '' : untitled,
    submit: async (name) => {
      const done = await createDiskEntry(
        root,
        parent,
        vault && kind === 'file' ? noteName(name) : name,
        kind,
      )
      if (done) await onCreated()
      return done
    },
  }
}
