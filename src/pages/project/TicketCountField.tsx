import { useRef, useState } from 'react'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input'
import { Skeleton } from '../../components/Skeleton'
import * as api from '../../lib/api'
import { errorMessage } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'

/**
 * The number of tickets a project completed on a day. Saves when the field loses
 * focus or on Enter. Emptying it removes the number, which is different from a 0.
 */
export function TicketCountField({ projectId, date }: { projectId: string; date: string }) {
  const stored = useAsync(() => api.getTicketCount(projectId, date), [projectId, date])
  /** `undefined` = showing the stored number. */
  const [draft, setDraft] = useState<number | null | undefined>(undefined)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)
  const saving = useRef<number | null | undefined>(undefined)

  if (stored.error) return <div className="small text-red">Couldn't load the ticket count: {stored.error}</div>

  const current = stored.data?.completed ?? null

  async function commit(next: number | null) {
    if (next === current) return setDraft(undefined)
    if (saving.current === next) return
    saving.current = next

    setState('saving')
    setError(null)
    try {
      if (next !== null) {
        stored.mutate(await api.saveTicketCount(projectId, date, next))
      } else if (stored.data) {
        await api.deleteTicketCount(stored.data.id)
        stored.mutate(null)
      }
      // Something typed while saving stays in the field.
      setDraft((typed) => (typed === next ? undefined : typed))
      setState('saved')
    } catch (err) {
      setError(errorMessage(err))
      setState('idle')
    } finally {
      saving.current = undefined
    }
  }

  return (
    <div className="ticket-count">
      <Field className="ticket-count-label">
        <FieldLabel className="field-label">Tickets completed</FieldLabel>
        {stored.loading ? (
          <Skeleton w={72} h={32} />
        ) : (
          <NumberInput
            value={draft !== undefined ? draft : current}
            min={0}
            max={99999}
            step={1}
            format={{ useGrouping: false, maximumFractionDigits: 0 }}
            onValueChange={(next, details) => {
              setDraft(next)
              setState('idle')
              // An agent's change has no blur or Enter to commit it.
              if (details.source === 'agent') void commit(next)
            }}
            onValueCommit={(next) => void commit(next)}
          >
            <NumberInputGroup className="ticket-count-group">
              <NumberInputControl placeholder="—" />
            </NumberInputGroup>
          </NumberInput>
        )}
      </Field>
      <span role="status" className={error ? 'small text-red' : state === 'saved' ? 'small text-green' : 'small muted'}>
        {error ?? (state === 'saving' ? 'Saving…' : state === 'saved' ? '✓ Saved' : '')}
      </span>
    </div>
  )
}
