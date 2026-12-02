import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ConfirmHost } from '../components/Confirm'
import { TICKETS_ENABLED } from '../lib/tickets'
import { project } from '../test/fixtures'
import { DashboardPage } from './DashboardPage'

const archived = { ...project, id: 'p2', name: 'Borealis', client: 'Initech', status: 'archived' as const }

const api = vi.hoisted(() => ({ loadDashboard: vi.fn(), createProject: vi.fn() }))
vi.mock('../lib/api', () => api)

const agent = createAgent({ allow: () => true })

beforeEach(() => {
  vi.clearAllMocks()
  api.loadDashboard.mockResolvedValue({ projects: [project, archived], sprints: [], payments: [], standups: [], meetings: [], ticketCounts: [] })
})

const open = async () => {
  render(
    <MemoryRouter>
      <ConfirmHost />
      <DashboardPage />
    </MemoryRouter>,
  )
  return screen.findByRole('heading', { name: 'All projects' })
}

const cards = () =>
  Array.from(document.querySelectorAll('.project-card h3')).map((h) => h.textContent)

test('an agent can search and filter the projects', async () => {
  await open()
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage)
    .map((entry) => entry.label)
  for (const label of ['+ New project', 'Search projects', 'Filter by status', 'Write Apollo stand-up']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  expect(cards()).toEqual(['Apollo'])

  const all = await agent.act({ steps: [{ ref: 'Filter by status', action: 'setValue', args: ['All projects'] }] })
  expect(all.ok, all.error?.message).toBe(true)
  await waitFor(() => expect(cards()).toEqual(['Apollo', 'Borealis']))

  const search = await agent.act({ steps: [{ ref: 'Search projects', action: 'setValue', args: ['initech'] }] })
  expect(search.ok, search.error?.message).toBe(true)
  await waitFor(() => expect(cards()).toEqual(['Borealis']))
})

test.runIf(!TICKETS_ENABLED)('tickets completed by client stay hidden while the feature is off', async () => {
  await open()
  expect(screen.queryByRole('heading', { name: 'Tickets completed by client' })).toBeNull()
  expect(screen.queryByText('Last 7 days')).toBeNull()
})

test('the search clears with its button', async () => {
  await open()
  const user = userEvent.setup()
  const search = screen.getByRole('searchbox', { name: 'Search projects' })
  await user.type(search, 'zzz')
  expect(await screen.findByText('No projects match this filter.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Clear search' }))
  expect((search as HTMLInputElement).value).toBe('')
  expect(document.activeElement).toBe(search)
  expect(cards()).toEqual(['Apollo'])
})

test('the status filter opens as a list and picks an option', async () => {
  await open()
  const user = userEvent.setup()
  const trigger = screen.getByRole('combobox', { name: 'Filter by status' })
  expect(trigger.textContent).toContain('Open projects')
  await user.click(trigger)
  const list = await screen.findByRole('listbox')
  await user.click(within(list).getByRole('option', { name: /Archived/ }))
  await waitFor(() => expect(cards()).toEqual(['Borealis']))
  expect(trigger.textContent).toContain('Archived')
})

test('+ New project opens the form with focus in the name', async () => {
  await open()
  await userEvent.setup().click(screen.getByRole('button', { name: '+ New project' }))
  const dialog = await screen.findByRole('dialog', { name: 'New project' })
  await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('textbox', { name: 'Project name' })))
})
