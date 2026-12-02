import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { endOfMonth, format, isSameMonth, parseISO, startOfMonth } from 'date-fns'
import { Button } from '@ui-sdk/react/button'
import { FileInput, FileInputTrigger } from '@ui-sdk/react/file-input'
import { Listbox, ListboxItem } from '@ui-sdk/react/listbox'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { useShortcutHint } from '@ui-sdk/react/shortcuts'
import { Calendar } from '../../components/Calendar'
import { confirmAction } from '../../components/Confirm'
import { ErrorBox } from '../../components/Feedback'
import { FullView } from '../../components/FullView'
import { Hint } from '../../components/Hint'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { NotesView } from '../../components/NotesView'
import { Loading, MarkdownSkeleton, Skeleton } from '../../components/Skeleton'
import * as api from '../../lib/api'
import { downloadText, errorMessage, formatDate, isISODate, plural, slugify, toISODate, todayISO } from '../../lib/format'
import { isBlankNotes, NOTES_FILE_ACCEPT, readNotesFile, toMarkdown, type Notes } from '../../lib/notesFile'
import { sanitizeHtml } from '../../lib/sanitizeHtml'
import { sprintForDate } from '../../lib/sprints'
import { dateFromFilename, standupTemplate } from '../../lib/standup'
import { TICKETS_ENABLED } from '../../lib/tickets'
import type { NotesFormat, Project, Sprint } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { useCalendarMonth } from '../../lib/useCalendarMonth'
import { DateListSkeleton, StandupEntriesSkeleton } from '../skeletons'
import { useProject } from './ProjectLayout'
import { TicketCountField } from './TicketCountField'

type View = 'day' | 'month'

const discardChanges = () =>
  confirmAction({
    title: 'Discard your stand-up changes?',
    description: "Your changes to this stand-up haven't been saved.",
    confirmLabel: 'Discard changes',
    cancelLabel: 'Keep editing',
    danger: true,
  })

export function StandupsTab() {
  const { project } = useProject()
  const [params, setParams] = useSearchParams()
  const dateParam = params.get('date')
  const selected = isISODate(dateParam) ? dateParam : todayISO()
  const view: View = params.get('view') === 'month' ? 'month' : 'day'

  const [month, setMonth] = useCalendarMonth(selected)

  const dates = useAsync(() => api.listStandupDates(project.id), [project.id])
  const sprints = useAsync(() => api.listSprints(project.id), [project.id])
  const dateSet = useMemo(() => new Set((dates.data ?? []).map((d) => d.date)), [dates.data])
  const ranges = useMemo(
    () => (sprints.data ?? []).map((s) => ({ start: s.start_date, end: s.end_date, label: s.name })),
    [sprints.data],
  )

  const dirty = useRef(false)
  const [version, setVersion] = useState(0)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const allDates = dates.data ?? []
  const prevDate = allDates.findLast((d) => d.date < selected)?.date
  const nextDate = allDates.find((d) => d.date > selected)?.date
  const monthDates = allDates.filter((d) => isSameMonth(parseISO(d.date), month))

  async function confirmDiscard() {
    if (dirty.current && !(await discardChanges())) return false
    dirty.current = false
    return true
  }

  async function go(next: { date?: string; view?: View }) {
    if (!(await confirmDiscard())) return
    setParams((prev) => {
      const p = new URLSearchParams(prev)
      if (next.date) p.set('date', next.date)
      if (next.view) p.set('view', next.view)
      return p
    })
  }

  // Full view is part of the URL (`&full=1`), so it survives a reload and can be shared.
  const full = view === 'day' && params.get('full') === '1'
  function setFull(on: boolean) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (on) p.set('full', '1')
        else p.delete('full')
        return p
      },
      { replace: !on },
    )
  }

  async function onImport(files: File[]) {
    if (files.length === 0 || !(await confirmDiscard())) return

    const byDate = new Map<string, Notes>()
    const noDate: string[] = []
    const empty: string[] = []
    try {
      for (const file of files) {
        // A single file without a date in its name goes to the selected day.
        const date = dateFromFilename(file.name) ?? (files.length === 1 ? selected : null)
        if (!date) {
          noDate.push(file.name)
          continue
        }
        const notes = await readNotesFile(file)
        if (isBlankNotes(notes.content, notes.format)) empty.push(file.name)
        else byDate.set(date, notes)
      }
    } catch (err) {
      setNotice({ tone: 'error', text: `Couldn't read the files: ${errorMessage(err)}` })
      return
    }
    const skipped =
      (noDate.length ? ` Skipped (no date in name): ${noDate.join(', ')}.` : '') +
      (empty.length ? ` Skipped (empty): ${empty.join(', ')}.` : '')
    if (byDate.size === 0) {
      setNotice({ tone: 'error', text: `Nothing imported.${skipped} Name files like 2026-10-13.md or 2026-10-13.html.` })
      return
    }
    const replacing = [...byDate.keys()].filter((d) => dateSet.has(d)).length
    if (
      replacing &&
      !(await confirmAction({
        title: `${plural(replacing, 'day')} already ${replacing === 1 ? 'has' : 'have'} a stand-up`,
        description: 'Replace them with the imported files?',
        confirmLabel: 'Replace stand-ups',
        danger: true,
      }))
    ) {
      return
    }
    try {
      await api.saveStandups(
        project.id,
        [...byDate].map(([date, notes]) => ({ date, content: notes.content, content_format: notes.format })),
      )
      dates.reload()
      setVersion((v) => v + 1)
      const imported = [...byDate.keys()].sort()
      setNotice({
        tone: 'success',
        text: `Imported ${plural(imported.length, 'stand-up')}.${skipped}`,
      })
      if (imported.length === 1) await go({ date: imported[0], view: 'day' })
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err) })
    }
  }

  const selectedInList = view === 'day' && monthDates.some((d) => d.date === selected)

  return (
    <div className="stack">
      <div className="toolbar">
        <SegmentedControl
          className="segmented"
          aria-label="View"
          value={view}
          onValueChange={(next, details) => {
            details.cancel()
            if (next) void go({ view: next as View })
          }}
        >
          <SegmentedControlItem value="day">Day</SegmentedControlItem>
          <SegmentedControlItem value="month">Month</SegmentedControlItem>
        </SegmentedControl>
        <Button
          className="btn btn-sm"
          onClick={() => {
            setMonth(startOfMonth(new Date()))
            void go({ date: todayISO() })
          }}
        >
          Today
        </Button>
        <div className="spacer" />
        <FileInput multiple accept={NOTES_FILE_ACCEPT} value={[]} onValueChange={(files) => void onImport(files)}>
          <Hint text="Markdown or HTML files named like 2026-10-13.md or 2026-10-13.html are placed on that date">
            <FileInputTrigger className="btn btn-sm">Import .md / .html</FileInputTrigger>
          </Hint>
        </FileInput>
      </div>

      {notice && (
        <div className={`alert alert-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          <span className="grow">{notice.text}</span>
          <Button className="icon-btn" onClick={() => setNotice(null)} aria-label="Dismiss">
            ×
          </Button>
        </div>
      )}
      {dates.error && <ErrorBox>{dates.error}</ErrorBox>}

      <div className="standups-layout">
        <aside className="stack">
          <div className="card">
            <Calendar
              month={month}
              onMonthChange={setMonth}
              selected={selected}
              onSelect={(date) => void go({ date, view: 'day' })}
              marked={dateSet}
              ranges={ranges}
            />
          </div>
          <div className="card">
            <h3 className="card-title">
              {format(month, 'MMMM')} · {dates.data ? plural(monthDates.length, 'stand-up') : <Skeleton w={80} />}
            </h3>
            {!dates.data ? (
              !dates.error && <DateListSkeleton />
            ) : monthDates.length === 0 ? (
              <p className="muted small">Nothing this month.</p>
            ) : (
              <Listbox
                className="date-list"
                aria-label={`Stand-ups in ${format(month, 'MMMM')}`}
                activation="manual"
                value={selectedInList ? selected : null}
                onValueChange={(date, details) => {
                  details.cancel()
                  if (typeof date === 'string') void go({ date, view: 'day' })
                }}
              >
                {monthDates.map((d) => (
                  <ListboxItem key={d.id} value={d.date} label={formatDate(d.date, 'EEE, MMM d')} className="date-list-item">
                    <span>{formatDate(d.date, 'EEE, MMM d')}</span>
                    <span className="muted small truncate">{sprintForDate(sprints.data ?? [], d.date)?.name}</span>
                  </ListboxItem>
                ))}
              </Listbox>
            )}
          </div>
        </aside>

        <section className="min-w-0">
          {view === 'day' ? (
            <StandupDay
              key={`${selected}:${version}`}
              project={project}
              date={selected}
              sprint={sprintForDate(sprints.data ?? [], selected)}
              prevDate={prevDate}
              nextDate={nextDate}
              onNavigate={(date) => void go({ date })}
              onChanged={dates.reload}
              dirty={dirty}
              full={full}
              onToggleFull={setFull}
            />
          ) : (
            <StandupMonth key={version} project={project} month={month} onOpen={(date) => void go({ date, view: 'day' })} />
          )}
        </section>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

interface StandupDayProps {
  project: Project
  date: string
  sprint: Sprint | null
  prevDate?: string
  nextDate?: string
  onNavigate: (date: string) => void
  onChanged: () => void
  dirty: { current: boolean }
  full: boolean
  onToggleFull: (full: boolean) => void
}

function StandupDay({ project, date, sprint, prevDate, nextDate, onNavigate, onChanged, dirty, full, onToggleFull }: StandupDayProps) {
  const entry = useAsync(() => api.getStandup(project.id, date), [project.id, date])
  /** `null` = not editing. */
  const [draft, setDraft] = useState<string | null>(null)
  const [draftFormat, setDraftFormat] = useState<NotesFormat>('markdown')
  const [baseline, setBaseline] = useState<Notes>({ content: '', format: 'markdown' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const saveHint = useShortcutHint('mod+enter')

  dirty.current = draft !== null && (draft !== baseline.content || draftFormat !== baseline.format)

  function edit(notes: Notes, base = notes) {
    setDraft(notes.content)
    setDraftFormat(notes.format)
    setBaseline(base)
    setError(null)
  }

  async function startEditing() {
    if (entry.data) return edit({ content: entry.data.content, format: entry.data.content_format })
    let previous: string | null = null
    if (prevDate) {
      try {
        const prev = await api.getStandup(project.id, prevDate)
        if (prev) previous = await toMarkdown(prev.content, prev.content_format)
      } catch {
        // Fall back to the plain template.
      }
    }
    edit({ content: standupTemplate(previous), format: 'markdown' })
  }

  async function convertToMarkdown() {
    if (draft === null) return
    try {
      setDraft(await toMarkdown(draft, 'html'))
      setDraftFormat('markdown')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function cancel() {
    if (dirty.current && !(await discardChanges())) return
    setDraft(null)
    setError(null)
  }

  async function save() {
    if (draft === null || busy) return
    if (isBlankNotes(draft, draftFormat)) return setError('The stand-up is empty.')
    setBusy(true)
    setError(null)
    try {
      const content = draftFormat === 'html' ? sanitizeHtml(draft) : draft
      entry.mutate(await api.saveStandup(project.id, date, content, draftFormat))
      setDraft(null)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!entry.data) return
    const ok = await confirmAction({
      title: 'Delete this stand-up?',
      description: `The stand-up for ${formatDate(date)} is deleted. This cannot be undone.`,
      confirmLabel: 'Delete forever',
      danger: true,
    })
    if (!ok) return
    try {
      await api.deleteStandup(entry.data.id)
      entry.mutate(null)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function loadFile(file: File | undefined) {
    if (!file) return
    try {
      edit(await readNotesFile(file), { content: '', format: 'markdown' })
    } catch (err) {
      setError(`Couldn't read ${file.name}: ${errorMessage(err)}`)
    }
  }

  const title = formatDate(date, 'MMMM d, yyyy')
  const eyebrow = (
    <div className="eyebrow">
      {format(parseISO(date), 'EEEE')}
      {date === todayISO() && ' · Today'}
    </div>
  )
  const sprintChip = sprint && <span className="chip">{sprint.name}</span>

  // The same component renders the card and the full view, so a draft survives switching.
  if (full) {
    return (
      <FullView
        label={`Stand-up, ${title}`}
        itemName="stand-up"
        accent={project.color}
        context={
          <>
            <span className="color-dot" />
            <span className="truncate">{project.name} · Stand-up</span>
          </>
        }
        onClose={() => onToggleFull(false)}
        onPrev={prevDate ? () => onNavigate(prevDate) : undefined}
        onNext={nextDate ? () => onNavigate(nextDate) : undefined}
      >
        <article className="fullview-doc">
          <header className="fullview-head">
            {eyebrow}
            <h1>{title}</h1>
            {sprintChip}
          </header>
          {body()}
        </article>
      </FullView>
    )
  }

  return (
    <article className="card standup-day">
      <header className="standup-day-header">
        <div className="min-w-0">
          {eyebrow}
          <h2>{title}</h2>
          {sprintChip}
        </div>
        <div className="btn-group">
          <Hint text="Previous stand-up">
            <Button className="btn btn-sm" disabled={!prevDate} focusableWhenDisabled onClick={() => prevDate && onNavigate(prevDate)}>
              ‹ Prev
            </Button>
          </Hint>
          <Hint text="Next stand-up">
            <Button className="btn btn-sm" disabled={!nextDate} focusableWhenDisabled onClick={() => nextDate && onNavigate(nextDate)}>
              Next ›
            </Button>
          </Hint>
          <Hint text="Read or write in a full-window view">
            <Button className="btn btn-sm" onClick={() => onToggleFull(true)}>
              Full view
            </Button>
          </Hint>
        </div>
      </header>
      {body()}
    </article>
  )

  function body() {
    return (
      <>
        {error && <ErrorBox>{error}</ErrorBox>}

        {TICKETS_ENABLED && date <= todayISO() && <TicketCountField projectId={project.id} date={date} />}

        {entry.loading ? (
          <Loading>
            <MarkdownSkeleton />
          </Loading>
        ) : entry.error ? (
          <ErrorBox>{entry.error}</ErrorBox>
        ) : draft !== null ? (
          <div className="stack">
            <MarkdownEditor
              label="Stand-up"
              value={draft}
              onChange={setDraft}
              format={draftFormat}
              onConvertToMarkdown={convertToMarkdown}
              rows={full ? 24 : 16}
              autoFocus
              onSubmitShortcut={save}
            />
            <div className="form-actions">
              <span className="muted small hide-sm">{saveHint.text} to save</span>
              <div className="spacer" />
              <Button className="btn" onClick={() => void cancel()} disabled={busy}>
                Cancel
              </Button>
              <Button className="btn btn-primary" onClick={save} disabled={busy} aria-keyshortcuts={saveHint.ariaKeyshortcuts}>
                {busy ? 'Saving…' : 'Save stand-up'}
              </Button>
            </div>
          </div>
        ) : entry.data ? (
          <>
            <NotesView content={entry.data.content} format={entry.data.content_format} />
            <footer className="standup-day-footer">
              <span className="muted small">Last edited {format(parseISO(entry.data.updated_at), 'MMM d, HH:mm')}</span>
              <div className="spacer" />
              <Button className="btn btn-sm btn-danger-ghost" aria-label={`Delete ${formatDate(date, 'MMM d')} stand-up`} onClick={() => void remove()}>
                Delete
              </Button>
              <DownloadNotes name={`${slugify(project.name)}-${date}`} content={entry.data.content} format={entry.data.content_format} />
              <Button className="btn btn-sm btn-primary" aria-label="Edit stand-up" onClick={startEditing}>
                Edit
              </Button>
            </footer>
          </>
        ) : (
          <div className="empty-day">
            <p className="muted">No stand-up for this day yet.</p>
            <div className="btn-row">
              <Button className="btn btn-primary" onClick={startEditing}>
                Write stand-up
              </Button>
              <FileInput accept={NOTES_FILE_ACCEPT} value={[]} onValueChange={(files) => void loadFile(files[0])}>
                <FileInputTrigger className="btn">Load .md or .html file</FileInputTrigger>
              </FileInput>
            </div>
            {prevDate && <p className="muted small">"Today" from your previous stand-up is carried over into "Yesterday".</p>}
          </div>
        )}
      </>
    )
  }
}

/** Downloads notes as they are: Markdown as .md, HTML as .html. */
function DownloadNotes({ name, content, format }: { name: string; content: string; format: NotesFormat }) {
  const ext = format === 'html' ? 'html' : 'md'
  return (
    <Button className="btn btn-sm" onClick={() => downloadText(`${name}.${ext}`, content, format)}>
      Download .{ext}
    </Button>
  )
}

// ---------------------------------------------------------------------------

function StandupMonth({ project, month, onOpen }: { project: Project; month: Date; onOpen: (date: string) => void }) {
  const from = toISODate(startOfMonth(month))
  const to = toISODate(endOfMonth(month))
  const list = useAsync(() => api.listStandupsInRange(project.id, from, to), [project.id, from, to])
  const entries = list.data ?? []

  async function downloadMonth() {
    const title = `# ${project.name} — Stand-ups, ${format(month, 'MMMM yyyy')}`
    // HTML stand-ups are converted, so the month reads as one Markdown document.
    const body = await Promise.all(
      entries.map(async (s) => `## ${formatDate(s.date, 'EEEE, MMMM d, yyyy')}\n\n${(await toMarkdown(s.content, s.content_format)).trim()}`),
    )
    downloadText(`${slugify(project.name)}-standups-${format(month, 'yyyy-MM')}.md`, [title, ...body].join('\n\n---\n\n') + '\n')
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <h2 className="toolbar-title">{format(month, 'MMMM yyyy')}</h2>
        <span className="muted">{list.loading ? <Skeleton w={80} /> : plural(entries.length, 'stand-up')}</span>
        <div className="spacer" />
        <Button className="btn btn-sm" disabled={list.loading || entries.length === 0} onClick={downloadMonth}>
          Download month .md
        </Button>
      </div>
      {list.loading ? (
        <Loading className="stack">
          <StandupEntriesSkeleton />
        </Loading>
      ) : list.error ? (
        <ErrorBox>{list.error}</ErrorBox>
      ) : entries.length === 0 ? (
        <div className="card empty-day">
          <p className="muted">No stand-ups in {format(month, 'MMMM yyyy')}.</p>
        </div>
      ) : (
        entries.map((s) => (
          <article key={s.id} className="card standup-entry">
            <Button className="standup-entry-date" onClick={() => onOpen(s.date)}>
              {formatDate(s.date, 'EEEE, MMMM d')}
            </Button>
            <NotesView content={s.content} format={s.content_format} />
          </article>
        ))
      )}
    </div>
  )
}
