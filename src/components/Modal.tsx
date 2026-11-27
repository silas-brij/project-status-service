import { useRef, useState, type ReactNode } from 'react'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { cx } from '../lib/format'
import { confirmAction } from './Confirm'

interface ModalProps {
  title: string
  onClose: () => void
  wide?: boolean
  dirty?: boolean
  children: ReactNode
}

// Put a `.modal-body` and `.modal-footer` inside, usually in a <form>. React's `autoFocus`
// sets no attribute for the dialog to find, so mark the first field with `data-autofocus`.
export function Modal({ title, onClose, wide, dirty, children }: ModalProps) {
  const [open, setOpen] = useState(true)
  const content = useRef<HTMLDivElement>(null)

  return (
    <Dialog
      open={open}
      closeOnOutsidePress={false}
      onOpenChange={(next, details) => {
        if (next) return setOpen(true)
        if (!dirty) return setOpen(false)
        details.cancel()
        confirmAction({
          title: 'Discard your changes?',
          description: `Your changes to "${title}" haven't been saved.`,
          confirmLabel: 'Discard changes',
          cancelLabel: 'Keep editing',
          danger: true,
        }).then((discard) => discard && setOpen(false))
      }}
      onOpenChangeComplete={(isOpen) => !isOpen && onClose()}
    >
      <DialogContent
        ref={content}
        className={cx('modal', wide && 'modal-wide')}
        initialFocus={() => content.current?.querySelector<HTMLElement>('[data-autofocus]')}
      >
        <header className="modal-header">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose className="icon-btn" aria-label="Close">
            ×
          </DialogClose>
        </header>
        {children}
      </DialogContent>
    </Dialog>
  )
}
