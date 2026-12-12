import { useState } from 'react'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'

import { renderLabels } from '#/lib/zpl/render'
import { DEFAULT_SETTINGS, readZplSize } from '#/lib/zpl/settings'
import type { LabelSettings, ZplSize } from '#/lib/zpl/settings'
import { zplStore, selectFile } from './store'

/** Wait for typing to pause before drawing the label. */
const RENDER_DELAY_MS = 600

export type LabelRender = Awaited<ReturnType<typeof renderLabels>> & {
  /** The exact source this result was rendered from. */
  source: string
  /** What the source's ^PW / ^LL ask for, which the settings override. */
  zplSize: ZplSize
}

/**
 * Panels showing the same label at the same settings share one render, and
 * exports reuse the one the preview already drew.
 */
export function labelRenderQuery(source: string, settings: LabelSettings) {
  return queryOptions({
    queryKey: ['label-render', source, settings],
    queryFn: async ({ signal }): Promise<LabelRender> => {
      const [result, zplSize] = await Promise.all([
        renderLabels(source, settings, signal),
        readZplSize(source, settings.dpmm),
      ])
      return { ...result, source, zplSize }
    },
    staleTime: Infinity,
    gcTime: 30_000,
    retry: false,
  })
}

export function useLabelRender(panelId: string) {
  const source = useSelector(
    zplStore,
    (state) => selectFile(state, panelId)?.source ?? '',
  )
  const settings = useSelector(
    zplStore,
    (state) => selectFile(state, panelId)?.settings ?? DEFAULT_SETTINGS,
  )
  const [debouncedSource] = useDebouncedValue(source, {
    wait: RENDER_DELAY_MS,
  })

  const query = useQuery({
    ...labelRenderQuery(debouncedSource, settings),
    placeholderData: keepPreviousData,
  })

  // Keep showing the last good render if a newer one fails outright.
  const [lastGood, setLastGood] = useState(query.data)
  if (query.data && query.data !== lastGood) setLastGood(query.data)

  return {
    render: query.data ?? lastGood,
    isRendering: query.isFetching || source !== debouncedSource,
    error: query.error,
    retry: () => void query.refetch(),
  }
}

/**
 * What another panel's preview shows, read from the cache that preview
 * fills without rendering again.
 */
export function useOtherPanelRender(panelId: string | undefined) {
  const source = useSelector(zplStore, (state) =>
    panelId === undefined ? '' : (selectFile(state, panelId)?.source ?? ''),
  )
  const settings = useSelector(zplStore, (state) =>
    panelId === undefined
      ? DEFAULT_SETTINGS
      : (selectFile(state, panelId)?.settings ?? DEFAULT_SETTINGS),
  )

  const [debouncedSource] = useDebouncedValue(source, { wait: RENDER_DELAY_MS })
  const query = useQuery({
    ...labelRenderQuery(debouncedSource, settings),
    // A hidden comparison target renders too, sharing the visible pane's cache.
    enabled: panelId !== undefined && source.trim().length > 0,
    placeholderData: keepPreviousData,
  })

  return {
    render: panelId === undefined ? undefined : query.data,
    /** Older than the panel's source until its preview catches up. */
    isStale:
      query.isPlaceholderData || query.isFetching || source !== debouncedSource,
  }
}
