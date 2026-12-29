import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { RowMenu, useRowContextMenus } from './explorer-parts'
import { DropdownMenuItem } from '#/components/ui/dropdown-menu'

afterEach(cleanup)

function Row({ onRename }: { onRename: () => void }) {
  const menus = useRowContextMenus()
  return (
    <div
      onContextMenu={menus.onContextMenu('a')}
      style={{ display: 'flex', justifyContent: 'space-between', width: 300 }}
    >
      a.xml
      <RowMenu label="Actions" {...menus.menu('a')}>
        <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
      </RowMenu>
    </div>
  )
}

const rightClick = () =>
  fireEvent.contextMenu(screen.getByText('a.xml'), { clientX: 30, clientY: 12 })

it('opens at the pointer on a right-click, then hands focus to its button', async () => {
  const onRename = vi.fn()
  render(<Row onRename={onRename} />)
  const button = screen.getByRole('button', { name: 'Actions' })
  rightClick()
  const menu = await screen.findByRole('menu')
  await expect.poll(() => menu.getBoundingClientRect().left).toBe(30)
  expect(menu.getBoundingClientRect().top).toBeCloseTo(14, 0)
  expect(button).toHaveProperty('ariaExpanded', 'true')

  fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }))
  expect(onRename).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  await expect.poll(() => document.activeElement).toBe(button)
  expect(button).toHaveProperty('ariaExpanded', 'false')
  expect(document.body.style.pointerEvents).not.toBe('none')
})

it('opens at its button from the keyboard, also after a right-click', async () => {
  render(<Row onRename={vi.fn()} />)
  const button = screen.getByRole('button', { name: 'Actions' })
  rightClick()
  fireEvent.keyDown(await screen.findByRole('menu'), { key: 'Escape' })
  await expect.poll(() => document.activeElement).toBe(button)

  act(() => void fireEvent.keyDown(button, { key: 'Enter' }))
  const menu = await screen.findByRole('menu')
  await expect
    .poll(() => menu.getBoundingClientRect().right)
    .toBeCloseTo(button.getBoundingClientRect().right, 0)
})
