import type { ReactElement } from 'react'
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from '@ui-sdk/react/tooltip'

interface HintProps {
  text: string
  // Only shown; bind the keys yourself.
  shortcut?: string
  // Rendered as the trigger, so it must forward its props and ref.
  children: ReactElement
}

export function Hint({ text, shortcut, children }: HintProps) {
  return (
    <Tooltip shortcut={shortcut}>
      <TooltipTrigger render={children} />
      <TooltipContent className="tooltip" sideOffset={6}>
        {text}
        {shortcut && <TooltipShortcut className="tooltip-shortcut" />}
      </TooltipContent>
    </Tooltip>
  )
}
