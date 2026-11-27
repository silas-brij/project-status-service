import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'

const TABS = [
  { value: 'overview', path: '', label: 'Overview' },
  { value: 'standups', path: 'standups', label: 'Stand-ups' },
  { value: 'meetings', path: 'meetings', label: 'Meetings' },
  { value: 'sprints', path: 'sprints', label: 'Sprints' },
  { value: 'payments', path: 'payments', label: 'Payments' },
]

function useCurrentTab(base: string) {
  const { pathname } = useLocation()
  const rest = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/|\/$/g, '') : ''
  return TABS.find((t) => t.path === rest)?.value ?? 'overview'
}

interface ProjectTabsProps {
  projectId: string
  className?: string
  header: ReactNode
  children: ReactNode
}

// Route tabs: each tab's link navigates, and the URL selects the tab, so there's no change handler.
export function ProjectTabs({ projectId, className, header, children }: ProjectTabsProps) {
  const base = `/projects/${projectId}`
  const current = useCurrentTab(base)
  return (
    <Tabs value={current} className={className}>
      <div className="project-header">
        {header}
        <TabsList className="tabs" aria-label="Project sections">
          {TABS.map((t) => (
            <TabsTab key={t.value} value={t.value} className="tab" render={<NavLink to={t.path ? `${base}/${t.path}` : base} end={!t.path} />}>
              {t.label}
            </TabsTab>
          ))}
        </TabsList>
      </div>
      {TABS.map((t) => (
        <TabsPanel key={t.value} value={t.value}>
          {children}
        </TabsPanel>
      ))}
    </Tabs>
  )
}
