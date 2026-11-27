import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, expect, test, vi } from 'vitest'
import { meeting, sprint, TODAY } from '../../test/fixtures'
import { location, renderTab } from '../../test/renderTab'
import type { Meeting } from '../../lib/types'
import { MeetingsTab } from './MeetingsTab'

const second: Meeting = { ...meeting, id: 'm2', title: 'Client demo', start_time: '14:00:00', end_time: null }

const api = vi.hoisted(() => ({
  listMeetings: vi.fn(),
  listSprints: vi.fn(),
  listMeetingsOn: vi.fn(),
  createMeeting: vi.fn(),
  updateMeeting: vi.fn(),
  deleteMeeting: vi.fn(),
}))
vi.mock('../../lib/api', () => api)

const agent = createAgent({ allow: () => true })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('notes-editor-mode', 'markdown')
  api.listMeetings.mockResolvedValue([meeting, second])
  api.listSprints.mockResolvedValue([sprint])
  api.listMeetingsOn.mockResolvedValue([meeting, second])
  api.createMeeting.mockImplementation(async (projectId: string, input: object) => ({ ...meeting, id: 'm3', project_id: projectId, ...input }))
})

const open = async () => {
  renderTab('meetings', <MeetingsTab />, `/projects/p1/meetings?date=${TODAY}`)
  return screen.findByRole('heading', { name: 'Kickoff' })
}

test('an agent can find every control and pick a meeting', async () => {
  await open()
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ['Today', '+ New meeting', '2 meetings on this day', 'Full view', 'Edit Kickoff', 'Delete Kickoff']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const picker = components.find((entry) => entry.label === '2 meetings on this day')
  const item = picker?.items?.find((i) => i.label.endsWith('Client demo'))
  expect(item, 'Client demo is missing from the picker').toBeTruthy()
  const result = await agent.act({ steps: [{ ref: '2 meetings on this day', action: 'setValue', args: [item!.label] }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(location.current).toContain('meeting=m2'))
  expect(await screen.findByRole('heading', { name: 'Client demo' })).toBeTruthy()
})

test('the month list selects a meeting', async () => {
  await open()
  const user = userEvent.setup()
  const list = screen.getByRole('listbox', { name: /^Meetings in / })
  const options = within(list).getAllByRole('option')
  expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['true', 'false'])
  await user.click(options[1])
  await waitFor(() => expect(location.current).toContain('meeting=m2'))
  await waitFor(() => expect(within(list).getAllByRole('option')[1].getAttribute('aria-selected')).toBe('true'))
})

test('a new meeting is filled in and saved, times included', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '+ New meeting' }))
  const dialog = await screen.findByRole('dialog', { name: 'New meeting' })
  const title = within(dialog).getByRole('combobox', { name: 'Title' })
  await waitFor(() => expect(document.activeElement).toBe(title))
  // The page's "+ New meeting" holds the dialog's name, so a step names the dialog by its ref.
  const form = agent.snapshot().find((entry) => entry.component === 'dialog' && !entry.offPage)

  const result = await agent.act({
    steps: [
      { ref: 'Title', action: 'setValue', args: ['Sprint planning'] },
      { ref: 'Start time', action: 'setValue', args: ['09:00'] },
      { ref: 'End time', action: 'setValue', args: ['10:30'] },
      { ref: 'Location or link', action: 'setValue', args: ['Room 3'] },
      { ref: 'Attendees', action: 'setValue', args: ['Ana, Ben'] },
      { ref: form!.ref, action: 'press', args: ['Create meeting'] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.createMeeting).toHaveBeenCalled())
  expect(api.createMeeting.mock.calls[0][1]).toMatchObject({
    title: 'Sprint planning',
    date: TODAY,
    start_time: '09:00',
    end_time: '10:30',
    location: 'Room 3',
    attendees: ['Ana', 'Ben'],
    notes: '',
  })
})

test('the title suggests common meetings as you type', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '+ New meeting' }))
  const dialog = await screen.findByRole('dialog', { name: 'New meeting' })
  const title = within(dialog).getByRole('combobox', { name: 'Title' })
  await user.type(title, 'Sprint')
  const listbox = await within(dialog).findByRole('listbox')
  const suggestions = within(listbox)
    .getAllByRole('option')
    .filter((o) => !o.hidden)
    .map((o) => o.textContent)
  expect(suggestions.length).toBeGreaterThan(0)
  expect(suggestions.every((s) => s?.toLowerCase().includes('sprint'))).toBe(true)
})

test('closing a changed meeting asks before discarding it', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '+ New meeting' }))
  const dialog = await screen.findByRole('dialog', { name: 'New meeting' })
  await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Retro')

  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  const question = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
  await user.click(within(question).getByRole('button', { name: 'Keep editing' }))
  await waitFor(() => expect(question.isConnected).toBe(false))
  expect(dialog.isConnected).toBe(true)

  await user.keyboard('{Escape}')
  const again = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
  await user.click(within(again).getByRole('button', { name: 'Discard changes' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New meeting' })).toBeNull())
  expect(api.createMeeting).not.toHaveBeenCalled()
})

test('an unchanged meeting closes without asking', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '+ New meeting' }))
  const dialog = await screen.findByRole('dialog', { name: 'New meeting' })
  await user.click(within(dialog).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New meeting' })).toBeNull())
  expect(screen.queryByRole('alertdialog')).toBeNull()
})
