import { useRef, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { useShortcut } from '@ui-sdk/react/shortcuts'
import { Hint } from './Hint'

interface FullViewProps {
  /** Accessible name, e.g. "Stand-up, October 13, 2026". */
  label: string
  /** Left side of the bar, e.g. the project name. */
  context: ReactNode
  /** What prev/next step through, e.g. "stand-up". */
  itemName: string
  /** Project color for dots, chips and progress bars inside the view. */
  accent?: string
  /** Buttons shown between prev/next and "Exit full view". */
  actions?: ReactNode
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  children: ReactNode
}

/**
 * A distraction-free reading view over the whole window.
 * Esc closes it; ← / → step to the previous / next item.
 */
export function FullView({ label, context, itemName, accent, actions, onClose, onPrev, onNext, children }: FullViewProps) {
  const content = useRef<HTMLDivElement>(null)
  useShortcut(onPrev ? 'arrowleft' : null, () => onPrev?.(), { layer: content, description: `Previous ${itemName}` })
  useShortcut(onNext ? 'arrowright' : null, () => onNext?.(), { layer: content, description: `Next ${itemName}` })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={content}
        className="fullview"
        initialFocus="content"
        style={accent ? ({ '--project-color': accent } as CSSProperties) : undefined}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <div className="fullview-bar">
          <div className="fullview-context">{context}</div>
          <div className="fullview-actions">
            <div className="btn-group">
              <Hint text={`Previous ${itemName}`} shortcut="arrowleft">
                <Button className="btn btn-sm" disabled={!onPrev} focusableWhenDisabled onClick={onPrev}>
                  ‹ Prev
                </Button>
              </Hint>
              <Hint text={`Next ${itemName}`} shortcut="arrowright">
                <Button className="btn btn-sm" disabled={!onNext} focusableWhenDisabled onClick={onNext}>
                  Next ›
                </Button>
              </Hint>
            </div>
            {actions}
            <Hint text="Back to the page" shortcut="escape">
              <DialogClose className="btn btn-sm">Exit full view</DialogClose>
            </Hint>
          </div>
        </div>
        <div className="fullview-body">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
