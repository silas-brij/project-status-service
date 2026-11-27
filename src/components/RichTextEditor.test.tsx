import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { expect, test, vi } from 'vitest'
import RichTextEditor from './RichTextEditor'

const agent = createAgent()

const open = () => {
  const onChange = vi.fn()
  render(<RichTextEditor value="hello" onChange={onChange} label="Notes" rows={4} />)
  return { onChange, toolbar: screen.getByRole('toolbar', { name: 'Formatting' }) }
}

test('the toolbar is one tab stop with named toggles', async () => {
  const { toolbar } = open()
  const buttons = within(toolbar).getAllByRole('button')
  expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
    'Heading',
    'Bold',
    'Italic',
    'Strikethrough',
    'Code',
    'Bulleted list',
    'Numbered list',
    'Checklist',
    'Link',
    'Quote',
    'Code block',
  ])
  expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1)
  expect(within(toolbar).getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('false')

  const user = userEvent.setup()
  buttons[0].focus()
  await user.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(buttons[1])
})

test('an agent can format with the toolbar', async () => {
  const { onChange } = open()
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage)
    .map((entry) => entry.label)
  for (const label of ['Bold', 'Bulleted list', 'Quote']) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({ steps: [{ ref: 'Bulleted list', action: 'setPressed', args: [true] }] })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('- hello'))
})

test('Link opens a popover that adds a link and closes', async () => {
  const { onChange, toolbar } = open()
  const user = userEvent.setup()
  await user.click(within(toolbar).getByRole('button', { name: 'Link' }))
  const popover = await screen.findByRole('dialog', { name: 'Link' })
  const address = within(popover).getByRole('textbox', { name: 'Link address' })
  await waitFor(() => expect(document.activeElement).toBe(address))
  await user.type(address, 'example.com{Enter}')
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.stringContaining('(https://example.com)')))
  await act(async () => {})
  expect(screen.queryByRole('dialog', { name: 'Link' })).toBeNull()
})
