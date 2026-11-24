import { formatMoney } from './format'
import type { Project } from './types'

type Budget = Pick<Project, 'budget_type' | 'budget' | 'hourly_rate' | 'budget_hours'>

export const isHourly = (p: Budget) => p.budget_type === 'hourly'

/** The fixed amount, or rate × budgeted hours. `null` when there is no total. */
export function budgetTotal(p: Budget): number | null {
  if (isHourly(p)) {
    return p.hourly_rate != null && p.budget_hours != null ? Number(p.hourly_rate) * Number(p.budget_hours) : null
  }
  return p.budget != null ? Number(p.budget) : null
}

/** "$100.00 / hour" */
export const formatRate = (rate: number, currency: string) => `${formatMoney(rate, currency)} / hour`

/** "1 hour", "37.5 hours" */
export function formatHours(hours: number) {
  const n = Number(hours)
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n)} ${n === 1 ? 'hour' : 'hours'}`
}
