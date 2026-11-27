import { format, isWeekend, parseISO } from 'date-fns'
import {
  Calendar as CalendarRoot,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'

const WEEK_STARTS_ON = 0 // Sunday

export interface CalendarRange {
  start: string
  end: string
  label: string
}

interface CalendarProps {
  month: Date
  onMonthChange: (month: Date) => void
  selected: string
  onSelect: (date: string) => void
  /** Dates that have an entry (shown with a dot). */
  marked: Set<string>
  /** What a dot means, for the legend and screen readers. */
  markedLabel?: string
  /** Date ranges (e.g. sprints) drawn as a bar under the days. */
  ranges?: CalendarRange[]
}

function rangePart(range: CalendarRange, iso: string) {
  if (range.start === iso && range.end === iso) return 'single'
  if (range.start === iso) return 'start'
  if (range.end === iso) return 'end'
  return 'middle'
}

export function Calendar({ month, onMonthChange, selected, onSelect, marked, markedLabel = 'Stand-up', ranges = [] }: CalendarProps) {
  return (
    <div className="calendar">
      <CalendarRoot
        value={selected}
        month={format(month, 'yyyy-MM')}
        onMonthChange={(next) => onMonthChange(parseISO(`${next}-01`))}
        onValueChange={(value, details) => {
          // The selected date lives in the URL, which may ask about unsaved changes first.
          details.cancel()
          if (typeof value === 'string') onSelect(value)
        }}
        weekStartsOn={WEEK_STARTS_ON}
        showOutsideDays
      >
        <div className="calendar-header">
          <CalendarPrevious className="icon-btn" aria-label="Previous month">
            ‹
          </CalendarPrevious>
          <CalendarHeading className="calendar-heading" />
          <CalendarNext className="icon-btn" aria-label="Next month">
            ›
          </CalendarNext>
        </div>
        <CalendarGrid className="calendar-grid">
          <CalendarWeekdays>
            {(index) => (
              <CalendarWeekday index={index} className="calendar-weekday">
                {(state) => state.name.slice(0, 2)}
              </CalendarWeekday>
            )}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => {
              const iso = cell.date
              const range = ranges.find((r) => r.start <= iso && iso <= r.end)
              const hasEntry = marked.has(iso)
              return (
                <CalendarDay
                  value={iso}
                  className="calendar-day"
                  data-marked={hasEntry || undefined}
                  data-weekend={isWeekend(parseISO(iso)) || undefined}
                  data-sprint={range ? rangePart(range, iso) : undefined}
                  aria-label={`${format(parseISO(iso), 'EEEE, MMMM d, yyyy')}${hasEntry ? `, has ${markedLabel.toLowerCase()}` : ''}${range ? `, ${range.label}` : ''}`}
                  title={range?.label}
                />
              )
            }}
          </CalendarWeeks>
        </CalendarGrid>
      </CalendarRoot>
      <div className="calendar-legend">
        <span>
          <i className="legend-dot" /> {markedLabel}
        </span>
        {ranges.length > 0 && (
          <span>
            <i className="legend-bar" /> Sprint
          </span>
        )}
      </div>
    </div>
  )
}
