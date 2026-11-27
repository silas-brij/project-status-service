import { toISODate } from '../lib/format'
import type { Meeting, Payment, Project, Sprint, Standup } from '../lib/types'

export const TODAY = toISODate(new Date())
const stamp = '2026-01-01T09:00:00Z'

export const project: Project = {
  id: 'p1',
  owner_id: 'u1',
  name: 'Apollo',
  client: 'Acme',
  description: 'Mobile app.',
  status: 'active',
  color: '#4f46e5',
  currency: 'USD',
  budget_type: 'fixed',
  budget: 12000,
  hourly_rate: null,
  budget_hours: null,
  start_date: '2026-01-05',
  end_date: '2026-12-18',
  created_at: stamp,
  updated_at: stamp,
}

export const sprint: Sprint = {
  id: 's1',
  project_id: 'p1',
  name: 'Sprint 1',
  goal: 'Ship login',
  start_date: TODAY,
  end_date: TODAY,
  status: 'active',
  notes: '- Tickets',
  created_at: stamp,
  updated_at: stamp,
}

export const standup: Standup = {
  id: 'su1',
  project_id: 'p1',
  date: TODAY,
  content: '## Yesterday\n\n- Planning',
  content_format: 'markdown',
  created_at: stamp,
  updated_at: stamp,
}

export const payment: Payment = {
  id: 'pay1',
  project_id: 'p1',
  title: 'Deposit',
  amount: 3000,
  due_date: TODAY,
  status: 'pending',
  paid_date: null,
  notes: null,
  created_at: stamp,
  updated_at: stamp,
}

export const meeting: Meeting = {
  id: 'm1',
  project_id: 'p1',
  title: 'Kickoff',
  date: TODAY,
  start_time: '09:30:00',
  end_time: '10:00:00',
  location: 'Room 3',
  attendees: ['Ana', 'Ben'],
  notes: '## Agenda\n\n- Scope',
  notes_format: 'markdown',
  created_at: stamp,
  updated_at: stamp,
}
