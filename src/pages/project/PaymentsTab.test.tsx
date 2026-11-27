import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, expect, test, vi } from 'vitest'
import { payment, TODAY } from '../../test/fixtures'
import { renderTab } from '../../test/renderTab'
import type { Payment } from '../../lib/types'
import { PaymentsTab } from './PaymentsTab'

const paid: Payment = { ...payment, id: 'pay0', title: 'Kickoff fee', amount: 1000, due_date: '2026-01-10', status: 'paid', paid_date: '2026-01-10' }

const api = vi.hoisted(() => ({
  listPayments: vi.fn(),
  createPayment: vi.fn(),
  updatePayment: vi.fn(),
  deletePayment: vi.fn(),
}))
vi.mock('../../lib/api', () => api)

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

beforeEach(() => {
  approve = false
  vi.clearAllMocks()
  api.listPayments.mockResolvedValue([paid, payment])
  api.updatePayment.mockResolvedValue(payment)
  api.createPayment.mockResolvedValue(payment)
  api.deletePayment.mockResolvedValue(undefined)
})

const open = async () => {
  renderTab('payments', <PaymentsTab />)
  return screen.findByRole('list', { name: 'Payment timeline' })
}

test('the timeline lists payments in order, with today marked', async () => {
  const timeline = await open()
  const items = within(timeline).getAllByRole('listitem')
  expect(items.map((i) => i.querySelector('[data-slot="timeline-title"]')?.textContent)).toEqual([
    'Kickoff fee',
    expect.stringContaining('Today'),
    'Deposit',
  ])
  expect(items[1].getAttribute('aria-current')).toBe('step')
  expect(items.filter((i) => i.tabIndex === 0)).toHaveLength(1)
})

test('an agent can find each payment’s actions by its title', async () => {
  await open()
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ['+ Add payment', 'Mark paid: Deposit', 'Edit Deposit', 'Delete Deposit', 'Edit Kickoff fee', 'Delete Kickoff fee']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  expect(labels).not.toContain('Mark paid: Kickoff fee')

  const result = await agent.act({ steps: [{ ref: 'Mark paid: Deposit', action: 'press' }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.updatePayment).toHaveBeenCalledWith('pay1', { status: 'paid', paid_date: TODAY }))
})

test('a payment is added with an amount, a status and a paid date', async () => {
  await open()
  await userEvent.setup().click(screen.getByRole('button', { name: '+ Add payment' }))
  await screen.findByRole('dialog', { name: 'Add payment' })
  const result = await agent.act({
    steps: [
      { ref: 'Title', action: 'setValue', args: ['Milestone 2'] },
      { ref: 'Amount (USD)', action: 'setValue', args: [2500.5] },
      { ref: 'Due date', action: 'setValue', args: ['2026-12-01'] },
      { ref: 'Status', action: 'setValue', args: ['Paid'] },
      { ref: 'Notes', action: 'setValue', args: ['Invoice 42'] },
      { ref: 'Save payment', action: 'press' },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.createPayment).toHaveBeenCalled())
  expect(api.createPayment.mock.calls[0]).toEqual([
    'p1',
    { title: 'Milestone 2', amount: 2500.5, due_date: '2026-12-01', status: 'paid', paid_date: TODAY, notes: 'Invoice 42' },
  ])
})

test('an empty required amount keeps the form open', async () => {
  await open()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '+ Add payment' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add payment' })
  await user.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Final invoice')
  await user.click(within(dialog).getByRole('button', { name: 'Save payment' }))
  expect(api.createPayment).not.toHaveBeenCalled()
  expect(dialog.isConnected).toBe(true)
})

test('deleting a payment needs the person to approve an agent', async () => {
  await open()
  const ask = { steps: [{ ref: 'Delete Deposit', action: 'press' }] }
  const answer = { steps: [{ ref: 'Delete this payment?', action: 'press', args: ['Delete forever'] }] }

  const first = await agent.act(ask)
  expect(first.ok, first.error?.message).toBe(true)
  expect((await agent.act(answer)).ok).toBe(false)
  expect(api.deletePayment).not.toHaveBeenCalled()
  const cancel = await agent.act({ steps: [{ ref: 'Delete this payment?', action: 'press', args: ['Cancel'] }] })
  expect(cancel.ok, cancel.error?.message).toBe(true)
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  approve = true
  const second = await agent.act(ask)
  expect(second.ok, second.error?.message).toBe(true)
  const result = await agent.act(answer)
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(api.deletePayment).toHaveBeenCalledWith('pay1'))
})
