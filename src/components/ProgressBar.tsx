import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress'

interface ProgressBarProps {
  value: number
  label: string
  valueText?: string
}

export function ProgressBar({ value, label, valueText }: ProgressBarProps) {
  return (
    <Progress value={value} aria-label={label} getValueLabel={valueText ? () => valueText : undefined}>
      <ProgressTrack className="progress">
        <ProgressIndicator className="progress-bar" />
      </ProgressTrack>
    </Progress>
  )
}
