import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router'
import { ConfirmHost } from '../components/Confirm'
import { project } from './fixtures'

export const location = { current: '' }

function TrackLocation() {
  const { pathname, search } = useLocation()
  location.current = pathname + search
  return null
}

export function renderTab(tab: string, element: ReactElement, url = `/projects/p1/${tab}`) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ConfirmHost />
      <TrackLocation />
      <Routes>
        <Route path="/projects/:projectId" element={<Outlet context={{ project }} />}>
          <Route path={tab} element={element} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}
