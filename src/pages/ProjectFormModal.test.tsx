import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, expect, test, vi } from 'vitest'
import { ConfirmHost } from '../components/Confirm'
import { project } from '../test/fixtures'
import { ProjectFormModal } from './ProjectFormModal'

const api = vi.hoisted(() => ({
  updateProject: vi.fn(),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
}))
vi.mock('../lib/api', () => api)

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

beforeEach(() => {
  approve = false
  vi.clearAllMocks()
  api.updateProject.mockImplementation(async (id: string, input: object) => ({ ...project, id, ...input }))
  api.deleteProject.mockResolvedValue(undefined)
})

function renderForm() {
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onDeleted: vi.fn() }
  render(
    <>
      <ConfirmHost />
      <ProjectFormModal project={project} {...props} />
    </>,
  )
  return props
}

test('an agent can find and change every field', async () => {
  const props = renderForm()
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    'Project name',
    'Client',
    'Status',
    'Start date',
    'End date',
    'Currency',
    'Budget type',
    'Budget',
    'Project color',
    'Custom color',
    'Delete project',
    'Save changes',
    'Edit project',
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: 'Project name', action: 'setValue', args: ['Atlas'] },
      { ref: 'Client', action: 'setValue', args: ['Globex'] },
      { ref: 'Status', action: 'setValue', args: ['On hold'] },
      { ref: 'End date', action: 'setValue', args: ['2026-12-31'] },
      { ref: 'Currency', action: 'setValue', args: ['EUR'] },
      { ref: 'Budget type', action: 'setValue', args: ['Hourly'] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)

  const hourly = await agent.act({
    steps: [
      { ref: 'Hourly rate', action: 'setValue', args: [120] },
      { ref: 'Budgeted hours', action: 'setValue', args: [10] },
    ],
  })
  expect(hourly.ok, hourly.error?.message).toBe(true)
  expect(await screen.findByText('≈ €1,200.00 in total')).toBeTruthy()

  const save = await agent.act({ steps: [{ ref: 'Save changes', action: 'press' }] })
  expect(save.ok, save.error?.message).toBe(true)
  await waitFor(() => expect(props.onSaved).toHaveBeenCalled())
  expect(api.updateProject).toHaveBeenCalledWith('p1', {
    name: 'Atlas',
    client: 'Globex',
    description: 'Mobile app.',
    status: 'on_hold',
    color: '#4f46e5',
    currency: 'EUR',
    budget_type: 'hourly',
    budget: null,
    hourly_rate: 120,
    budget_hours: 10,
    start_date: '2026-01-05',
    end_date: '2026-12-31',
  })
})

test('a preset color is chosen from the swatches', async () => {
  const props = renderForm()
  const user = userEvent.setup()
  const swatches = screen.getByRole('listbox', { name: 'Preset colors' })
  const options = Array.from(swatches.querySelectorAll<HTMLElement>('[role="option"]'))
  expect(options).toHaveLength(8)
  expect(options[0].getAttribute('aria-selected')).toBe('true')
  await user.click(options[1])
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(props.onSaved).toHaveBeenCalled())
  expect(api.updateProject.mock.calls[0][1]).toMatchObject({ color: '#0ea5e9' })
})

test('focus starts in the project name, and Escape and Cancel close the dialog', async () => {
  const props = renderForm()
  const user = userEvent.setup()
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Project name' })))
  await user.keyboard('{Escape}')
  await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(1))
})

test('Cancel closes the dialog without saving', async () => {
  const props = renderForm()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(1))
  expect(api.updateProject).not.toHaveBeenCalled()
})

test('an agent closes the dialog with its Cancel button', async () => {
  const props = renderForm()
  const result = await agent.act({ steps: [{ ref: 'Edit project', action: 'press', args: ['Cancel'] }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(1))
})

test('deleting asks first, and an agent needs the person to approve', async () => {
  const props = renderForm()
  const ask = { steps: [{ ref: 'Delete project', action: 'press' }] }
  const answer = { steps: [{ ref: 'Delete "Apollo"?', action: 'press', args: ['Delete forever'] }] }

  expect((await agent.act(ask)).ok).toBe(true)
  expect((await agent.act(answer)).ok).toBe(false)
  expect(api.deleteProject).not.toHaveBeenCalled()

  approve = true
  expect((await agent.act(ask)).ok).toBe(true)
  const result = await agent.act(answer)
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.deleteProject).toHaveBeenCalledWith('p1'))
  await waitFor(() => expect(props.onDeleted).toHaveBeenCalled())
})

test('a person can keep the project from the delete question', async () => {
  renderForm()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Delete project' }))
  const question = await screen.findByRole('alertdialog', { name: 'Delete "Apollo"?' })
  await waitFor(() => expect(document.activeElement?.textContent).toBe('Cancel'))
  await act(async () => (document.activeElement as HTMLElement).click())
  await waitFor(() => expect(question.isConnected).toBe(false))
  expect(api.deleteProject).not.toHaveBeenCalled()
})

test('a press outside the dialog keeps it open', async () => {
  const props = renderForm()
  await userEvent.setup().click(document.body)
  await act(async () => {})
  expect(screen.getByRole('dialog', { name: 'Edit project' })).toBeTruthy()
  expect(props.onClose).not.toHaveBeenCalled()
})
