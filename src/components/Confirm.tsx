import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  createConfirm,
} from '@ui-sdk/react/alert-dialog'

interface ConfirmRequest {
  title: string
  description?: string
  // Keep it different from the button that asked, like "Delete forever" for "Delete", so an agent can tell them apart.
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
}

type Confirm = ReturnType<typeof createConfirm<ConfirmRequest>>

const askPerson = createConfirm<ConfirmRequest>()
// Separate, so it can ask while one of the app's own questions is open.
const askForAgent = createConfirm<ConfirmRequest>()

export function confirmAction(request: ConfirmRequest) {
  return askPerson(request)
}

export function confirmAgentStep(request: ConfirmRequest) {
  return askForAgent(request)
}

// Mount once, near the root.
export function ConfirmHost() {
  return (
    <>
      <ConfirmDialog confirm={askPerson} />
      <ConfirmDialog confirm={askForAgent} hiddenFromAgents />
    </>
  )
}

function ConfirmDialog({ confirm, hiddenFromAgents }: { confirm: Confirm; hiddenFromAgents?: boolean }) {
  return (
    <AlertDialog controller={confirm.controller}>
      <AlertDialogContent<ConfirmRequest> className="modal modal-confirm" data-agent-hidden={hiddenFromAgents || undefined}>
        {({ payload }) =>
          payload && (
            <>
              <div className="modal-body">
                <AlertDialogTitle className="modal-confirm-title">{payload.title}</AlertDialogTitle>
                {payload.description && <AlertDialogDescription className="muted">{payload.description}</AlertDialogDescription>}
              </div>
              <div className="modal-footer">
                <div className="spacer" />
                <AlertDialogClose className="btn">{payload.cancelLabel ?? 'Cancel'}</AlertDialogClose>
                <AlertDialogClose
                  value="confirm"
                  className={payload.danger ? 'btn btn-danger' : 'btn btn-primary'}
                  data-agent-confirm={payload.description ?? payload.title}
                >
                  {payload.confirmLabel}
                </AlertDialogClose>
              </div>
            </>
          )
        }
      </AlertDialogContent>
    </AlertDialog>
  )
}
