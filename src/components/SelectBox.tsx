import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { cx } from '../lib/format'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

interface SelectBoxProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: SelectOption<T>[]
  className?: string
  // Needed outside a Field, which names it otherwise.
  'aria-label'?: string
}

export function SelectBox<T extends string>({ value, onValueChange, options, className, 'aria-label': label }: SelectBoxProps<T>) {
  return (
    <Select<T> value={value} onValueChange={(next) => next != null && onValueChange(next as T)} items={options}>
      <SelectTrigger className={cx('select-trigger', className)} aria-label={label}>
        <SelectValue />
        <Chevron />
      </SelectTrigger>
      <SelectContent className="popup" sideOffset={4}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="popup-item">
            {option.label}
            <SelectItemIndicator className="popup-check">✓</SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export const Chevron = () => (
  <svg className="chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m4 6 4 4 4-4" />
  </svg>
)
