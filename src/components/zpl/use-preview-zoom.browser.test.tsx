import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { usePreviewZoom } from './use-preview-zoom'

/** A pane that scrolls over content of the given size. */
function viewport(width: number, height: number) {
  const element = document.createElement('div')
  element.style.cssText =
    'width:200px;height:100px;overflow:scroll;scrollbar-width:none'
  const content = document.createElement('div')
  content.style.cssText = `width:${width}px;height:${height}px`
  element.appendChild(content)
  document.body.appendChild(element)
  const resize = (w: number, h: number) => {
    content.style.width = `${w}px`
    content.style.height = `${h}px`
  }
  return { element, resize }
}

function preview(element: HTMLDivElement, panelId: string) {
  return renderHook(
    ({ scale }) =>
      usePreviewZoom({
        panelId,
        viewportElement: element,
        viewportHeight: 100,
        scale,
        hasLabels: true,
        syncZoom: true,
      }),
    { initialProps: { scale: 1 } },
  )
}

const position = ({ scrollLeft, scrollTop }: Element) => [scrollLeft, scrollTop]
/** Long enough for the browser to report every scroll so far. */
const settled = () =>
  act(async () => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  })

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
})

describe('preview zoom scrolling', () => {
  it('keeps the viewport center in place when scale changes', () => {
    const { element, resize } = viewport(400, 200)
    element.scrollTo(100, 50)
    const hook = preview(element, 'one')
    const scrollTo = vi.spyOn(element, 'scrollTo')
    resize(800, 400)
    hook.rerender({ scale: 2 })
    expect(position(element)).toEqual([300, 150])
    hook.rerender({ scale: 2 })
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('syncs other previews without a shorter one pulling them back', async () => {
    const { element: first } = viewport(1000, 500)
    const { element: second } = viewport(260, 120)
    preview(first, 'one')
    const other = preview(second, 'two')
    first.scrollTo(300, 200)
    await settled()
    expect(position(second)).toEqual([60, 20])
    expect(position(first)).toEqual([300, 200])
    second.scrollTo(30, 10)
    await settled()
    expect(position(first)).toEqual([30, 10])
    other.unmount()
    first.scrollTo(50, 15)
    await settled()
    expect(position(second)).toEqual([30, 10])
  })
})
