import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from '@ui-sdk/react/date-picker'

interface DateFieldProps {
  // An ISO date, or '' for none.
  value: string
  onChange: (value: string) => void
  required?: boolean
  min?: string
}

export function DateField({ value, onChange, required, min }: DateFieldProps) {
  return (
    <DatePicker
      value={value || null}
      onValueChange={(next) => onChange(typeof next === 'string' ? next : '')}
      required={required}
      min={min || undefined}
      weekStartsOn={0}
      showOutsideDays
    >
      <div className="date-field">
        <DatePickerInput className="date-field-input" />
        <DatePickerTrigger className="icon-btn date-field-trigger" />
      </div>
      <DatePickerContent className="popup calendar" sideOffset={4} align="start">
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
          <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} className="calendar-day" />}</CalendarWeeks>
        </CalendarGrid>
      </DatePickerContent>
    </DatePicker>
  )
}
