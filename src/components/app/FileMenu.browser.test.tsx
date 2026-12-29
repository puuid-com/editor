import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import { FileMenu } from './FileMenu'
import { TabStrip } from './TabStrip'
import { setCard } from './ui-store'
import { TooltipProvider } from '#/components/ui/tooltip'

const files = ['a.xml', 'b.xml'].map((name) => ({
  id: name,
  name,
  profileId: '',
  empty: true,
}))
const pane = { id: 'main', wide: true, hasPanel: false }

afterEach(() => {
  act(() => setCard(null))
  cleanup()
})

function renderBar() {
  render(
    <div style={{ position: 'fixed', inset: '0 0 auto' }}>
      <div style={{ height: 36 }}>
        <TabStrip files={files} activeId="a.xml" pane={pane} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <FileMenu
          file={{ id: 'a.xml', name: 'a.xml' }}
          files={files}
          pane={pane}
          compact={false}
        >
          <button type="button">More</button>
        </FileMenu>
      </div>
    </div>,
    { wrapper: TooltipProvider },
  )
}

const card = () => screen.findByRole('dialog')
const rightClick = (x: number) =>
  fireEvent.contextMenu(screen.getByRole('tab', { name: 'a.xml' }), {
    clientX: x,
    clientY: 20,
  })

it('opens at the pointer on a right-click, and follows the next one', async () => {
  renderBar()
  rightClick(12)
  const opened = await card()
  await expect.poll(() => opened.getBoundingClientRect().left).toBe(12)
  expect(opened.getBoundingClientRect().top).toBeCloseTo(22, 0)

  rightClick(20)
  await expect.poll(() => opened.getBoundingClientRect().left).toBe(20)
})

it('opens under its button on a click, also after a right-click', async () => {
  renderBar()
  rightClick(12)
  await card()
  act(() => setCard(null))

  fireEvent.click(screen.getByRole('button', { name: 'More' }))
  const opened = await card()
  const button = screen.getByText('More')
  await expect
    .poll(() => opened.getBoundingClientRect().right)
    .toBeGreaterThan(window.innerWidth - 10)
  expect(opened.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    button.getBoundingClientRect().bottom,
  )
})
