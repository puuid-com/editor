import { labelDots } from './settings'
import type { LabelSettings, PrintDensity } from './settings'

export interface RenderedLabel {
  canvas: HTMLCanvasElement
  width: number
  height: number
  printDensity: PrintDensity
}

/** Preview, comparison and export all use the same in-browser raster. */
export async function renderLabels(
  source: string,
  settings: LabelSettings,
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  if (!source.trim()) return { labels: [], total: 0, warnings: [] }
  if (import.meta.env.SSR && !import.meta.env.TEST)
    throw new Error('Labels render in the browser')
  const { renderZpl } = await import('zplr/web')
  const job = await renderZpl(source, {
    ...labelDots(settings),
    printDensity: settings.dpmm,
    limits: { maxLabels: 50 },
  })
  signal.throwIfAborted()
  return {
    // Don't retain the raw raster or the parser's document in the query cache.
    labels: job.labels.map(({ canvas, width, height, printDensity }) => ({
      canvas,
      width,
      height,
      printDensity,
    })),
    total: Math.max(job.document.labels.length, job.labels.length),
    warnings: job.diagnostics
      .filter((d) => d.severity !== 'info')
      .map((d) => ({
        from: d.span?.start ?? 0,
        to: d.span?.end ?? 0,
        command: d.command ?? d.code,
        message: d.message,
      })),
  }
}
