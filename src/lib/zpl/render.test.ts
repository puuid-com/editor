import { afterEach, expect, it, vi } from 'vitest'
import { renderLabels } from './render'
import { DEFAULT_SETTINGS } from './settings'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('draws a label at the selected size without uploading the source', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const putImageData = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createImageData: (width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
    putImageData,
  } as unknown as CanvasRenderingContext2D)
  const result = await renderLabels(
    '^XA^PW400^FO10,10^FDprivate^FS^XZ',
    { ...DEFAULT_SETTINGS, widthIn: 1, heightIn: 1 },
    new AbortController().signal,
  )
  expect(result.labels).toMatchObject([
    { width: 203, height: 203, printDensity: 8 },
  ])
  expect(putImageData).toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
})
