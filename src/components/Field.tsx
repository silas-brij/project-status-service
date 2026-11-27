import type { ReactNode } from 'react'
import { Field as FieldRoot, FieldDescription, FieldLabel } from '@ui-sdk/react/field'
import { cx } from '../lib/format'

interface FieldProps {
  label: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}

export function Field({ label, hint, className, children }: FieldProps) {
  return (
    <FieldRoot className={cx('field', className)}>
      <FieldLabel className="field-label">{label}</FieldLabel>
      {children}
      {hint && <FieldDescription className="field-hint">{hint}</FieldDescription>}
    </FieldRoot>
  )
}
