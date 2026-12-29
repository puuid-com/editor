import { IconFileCode, IconRestore } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useState } from 'react'

import { notify } from './notice-store'
import { setArchiveOpen, uiStore } from './ui-store'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { useArchivedFiles } from '#/hooks/use-files'
import { formatDateTime } from '#/lib/dates'
import { ARCHIVE_LIMIT, restoreFile } from '#/lib/store/files'
import { setActive } from '#/lib/store/session'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

export function ArchiveDialog() {
  const open = useSelector(uiStore, (s) => s.archiveOpen)
  const files = useArchivedFiles()
  const [restoring, setRestoring] = useState<string | null>(null)

  const restore = async (id: string) => {
    setRestoring(id)
    await restoreFile(id)
      .then(
        (restored) => {
          if (restored) {
            setActive(restored)
            setArchiveOpen(false)
            notify.success(m.archive_restored())
          }
        },
        () => {
          notify.error(m.archive_restore_failed())
        },
      )
      .finally(() => {
        setRestoring(null)
      })
  }

  return (
    <Dialog open={open} onOpenChange={setArchiveOpen}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{m.archive_title()}</DialogTitle>
          <DialogDescription>
            {m.archive_description({ count: ARCHIVE_LIMIT })}
          </DialogDescription>
        </DialogHeader>
        {files.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {m.archive_empty()}
          </p>
        ) : (
          <ul className="divide-y border-y">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex min-w-0 items-center gap-3 py-2.5"
              >
                <IconFileCode className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate font-mono text-[13px]"
                    title={file.name}
                  >
                    {file.name}
                  </p>
                  <time
                    dateTime={new Date(file.deletedAt!).toISOString()}
                    className="text-[11px] text-muted-foreground"
                  >
                    {formatDateTime(file.deletedAt!, getLocale())}
                  </time>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 touch"
                  aria-label={m.archive_restore_file({ name: file.name })}
                  disabled={restoring !== null}
                  onClick={() => void restore(file.id)}
                >
                  <IconRestore />
                  {m.archive_restore()}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
