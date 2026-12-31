import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import { CommandMenu } from './CommandMenu'
import { setPalette } from './ui-store'
import { m } from '#/paraglide/messages'

afterEach(() => {
  cleanup()
  setPalette(null)
})

function open(palette: 'commands' | 'actions') {
  setPalette(palette)
  render(<CommandMenu files={[]} activeId="a" onOpenFromDisk={() => {}} />)
}

const about = [m.palette_current, m.palette_edit]
const rest = [m.palette_files, m.palette_file, m.palette_preferences]

it('lists files, actions and preferences', () => {
  open('commands')
  for (const heading of [...about, ...rest])
    expect(screen.getByText(heading())).toBeTruthy()
})

it('lists only what the file can do when opened from its bar', () => {
  open('actions')
  expect(
    screen.getByRole('dialog', { name: m.palette_actions_title() }),
  ).toBeTruthy()
  expect(
    screen.getByPlaceholderText(m.palette_actions_placeholder()),
  ).toBeTruthy()
  for (const heading of about) expect(screen.getByText(heading())).toBeTruthy()
  for (const heading of rest) expect(screen.queryByText(heading())).toBeNull()
})
