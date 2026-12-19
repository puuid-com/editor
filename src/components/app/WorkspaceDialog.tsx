import { IconFolderRoot } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useState } from 'react'

import { openDefaultFolder, openFolder } from './disk-workspace'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import type { Desktop } from '#/lib/desktop'
import { rootsLoaded, rootsStore } from '#/lib/store/disk'
import { m } from '#/paraglide/messages'

/**
 * In the macOS and Windows app, asks for a workspace folder while none is
 * open: the first time, and after the last one is closed. It only goes away
 * once there is one.
 */
export function WorkspaceDialog({ desktop }: { desktop: Desktop }) {
  const missing = useSelector(
    rootsStore,
    (roots) => roots.length === 0 && rootsLoaded(),
  )
  const [busy, setBusy] = useState(false)
  const { data: path } = useQuery({
    queryKey: ['default-workspace'],
    queryFn: desktop.defaultWorkspace,
  })
  const pick = (open: () => Promise<unknown>) => {
    setBusy(true)
    void open().finally(() => setBusy(false))
  }
  return (
    <AlertDialog open={missing}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.workspace_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.workspace_description()}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 font-mono text-xs">
          <IconFolderRoot className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-all">{path}</span>
        </p>
        <AlertDialogFooter>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => pick(openFolder)}
          >
            {m.workspace_choose()}
          </Button>
          <Button
            disabled={busy || !path}
            onClick={() => pick(openDefaultFolder)}
          >
            {m.workspace_use()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
