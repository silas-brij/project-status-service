import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'

interface DecimalInputProps {
  value: number | null
  onChange: (value: number | null) => void
  required?: boolean
}

export function DecimalInput({ value, onChange, required }: DecimalInputProps) {
  return (
    <NumberInput value={value} onValueChange={onChange} min={0} step={0.01} required={required} format={{ maximumFractionDigits: 2 }}>
      <NumberInputGroup className="number-group">
        <NumberInputControl />
      </NumberInputGroup>
    </NumberInput>
  )
}
