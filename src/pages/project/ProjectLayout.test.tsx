import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { project } from '../../test/fixtures'
import { location } from '../../test/renderTab'
import { ProjectLayout, useProject } from './ProjectLayout'

const api = vi.hoisted(() => ({ getProject: vi.fn() }))
vi.mock('../../lib/api', () => api)

beforeEach(() => {
  api.getProject.mockResolvedValue(project)
})

function Page({ name }: { name: string }) {
  const { project } = useProject()
  const { pathname } = useLocation()
  location.current = pathname
  return <p>{`${name} of ${project.name}`}</p>
}

const open = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/projects/:projectId" element={<ProjectLayout />}>
          <Route index element={<Page name="Overview" />} />
          <Route path="standups" element={<Page name="Stand-ups" />} />
          <Route path="sprints" element={<Page name="Sprints" />} />
          <Route path="*" element={<Outlet />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )

test('the URL selects the tab, and its panel shows the page', async () => {
  open('/projects/p1/standups')
  await screen.findByText('Stand-ups of Apollo')
  const tabs = screen.getByRole('tablist', { name: 'Project sections' })
  const all = within(tabs).getAllByRole('tab')
  expect(all.map((t) => t.textContent)).toEqual(['Overview', 'Stand-ups', 'Meetings', 'Sprints', 'Payments'])
  expect(all.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false', 'false'])
  expect(all.filter((t) => t.tabIndex === 0)).toEqual([all[1]])
  const panel = screen.getByRole('tabpanel')
  expect(panel.getAttribute('aria-labelledby')).toBe(all[1].id)
  expect(within(panel).getByText('Stand-ups of Apollo')).toBeTruthy()
})

test('a tab is a link that navigates', async () => {
  open('/projects/p1')
  const user = userEvent.setup()
  await screen.findByText('Overview of Apollo')
  const tab = screen.getByRole('tab', { name: 'Sprints' })
  expect(tab.getAttribute('href')).toBe('/projects/p1/sprints')
  await user.click(tab)
  await waitFor(() => expect(location.current).toBe('/projects/p1/sprints'))
  expect(tab.getAttribute('aria-selected')).toBe('true')
  expect(screen.getByText('Sprints of Apollo')).toBeTruthy()
})
