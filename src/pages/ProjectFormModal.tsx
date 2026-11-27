import { useState, type FormEvent } from 'react'
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteItem, AutocompleteList } from '@ui-sdk/react/autocomplete'
import { Button } from '@ui-sdk/react/button'
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
} from '@ui-sdk/react/color-picker'
import { DialogClose } from '@ui-sdk/react/dialog'
import { FieldLegend, FieldSet } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { confirmAction } from '../components/Confirm'
import { DateField } from '../components/DateField'
import { DecimalInput } from '../components/DecimalInput'
import { ErrorBox } from '../components/Feedback'
import { Field } from '../components/Field'
import { MarkdownEditor } from '../components/MarkdownEditor'
import { Modal } from '../components/Modal'
import { SelectBox } from '../components/SelectBox'
import * as api from '../lib/api'
import { budgetTotal } from '../lib/budget'
import { errorMessage, formatMoney } from '../lib/format'
import { PROJECT_STATUS, PROJECT_STATUSES } from '../lib/status'
import type { BudgetType, Project, ProjectStatus } from '../lib/types'

const COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b']
const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'INR', 'AUD', 'CAD', 'CHF', 'SGD', 'HKD', 'BRL', 'MXN', 'UAH', 'PLN']
const STATUS_OPTIONS = PROJECT_STATUSES.map((s) => ({ value: s, label: PROJECT_STATUS[s].label }))
const BUDGET_TYPES: { value: BudgetType; label: string }[] = [
  { value: 'fixed', label: 'Fixed price' },
  { value: 'hourly', label: 'Hourly' },
]

interface ProjectFormModalProps {
  project?: Project
  onClose: () => void
  onSaved: (project: Project) => void
  onDeleted?: () => void
}

export function ProjectFormModal({ project, onClose, onSaved, onDeleted }: ProjectFormModalProps) {
  const [form, setForm] = useState({
    name: project?.name ?? '',
    client: project?.client ?? '',
    description: project?.description ?? '',
    status: project?.status ?? ('active' as ProjectStatus),
    color: project?.color ?? COLORS[0],
    currency: project?.currency ?? 'USD',
    budget_type: project?.budget_type ?? ('fixed' as BudgetType),
    budget: project?.budget ?? null,
    hourly_rate: project?.hourly_rate ?? null,
    budget_hours: project?.budget_hours ?? null,
    start_date: project?.start_date ?? '',
    end_date: project?.end_date ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  // Only the fields of the chosen budget type are saved; the others are cleared.
  const hourly = form.budget_type === 'hourly'
  const budget = {
    budget_type: form.budget_type,
    budget: hourly ? null : form.budget,
    hourly_rate: hourly ? form.hourly_rate : null,
    budget_hours: hourly ? form.budget_hours : null,
  }
  const hourlyTotal = hourly ? budgetTotal(budget) : null
  const currencyOk = /^[A-Z]{3}$/.test(form.currency.trim().toUpperCase())

  async function submit(e: FormEvent) {
    e.preventDefault()
    const currency = form.currency.trim().toUpperCase()
    if (!/^[A-Z]{3}$/.test(currency)) return setError('Currency must be a 3-letter code such as USD or EUR.')
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      return setError('The end date must be on or after the start date.')
    }
    setBusy(true)
    setError(null)
    try {
      const input = {
        name: form.name.trim(),
        client: form.client.trim() || null,
        description: form.description.trim() || null,
        status: form.status,
        color: form.color,
        currency,
        ...budget,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      }
      onSaved(project ? await api.updateProject(project.id, input) : await api.createProject(input))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!project || !onDeleted) return
    const ok = await confirmAction({
      title: `Delete "${project.name}"?`,
      description: 'All of its stand-ups, meetings, sprints and payments will be deleted too. This cannot be undone.',
      confirmLabel: 'Delete forever',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    try {
      await api.deleteProject(project.id)
      onDeleted()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div className="modal-body">
          {error && <ErrorBox>{error}</ErrorBox>}
          <div className="form-grid">
            <Field label="Project name" className="span-2">
              <Input required data-autofocus value={form.name} onValueChange={(v) => set('name', v)} placeholder="e.g. Acme mobile app" />
            </Field>
            <Field label="Client">
              <Input value={form.client} onValueChange={(v) => set('client', v)} placeholder="Optional" />
            </Field>
            <Field label="Status">
              <SelectBox value={form.status} onValueChange={(v) => set('status', v)} options={STATUS_OPTIONS} />
            </Field>
            <Field label="Start date">
              <DateField value={form.start_date} onChange={(v) => set('start_date', v)} />
            </Field>
            <Field label="End date">
              <DateField value={form.end_date} onChange={(v) => set('end_date', v)} min={form.start_date} />
            </Field>
            <Field label="Currency">
              <Autocomplete value={form.currency} onValueChange={(v) => set('currency', v.toUpperCase())}>
                <AutocompleteInput maxLength={3} autoCapitalize="characters" />
                <AutocompleteContent className="popup" sideOffset={4}>
                  <AutocompleteEmpty className="popup-empty">Any 3-letter code works.</AutocompleteEmpty>
                  <AutocompleteList>
                    {CURRENCIES.map((c) => (
                      <AutocompleteItem key={c} value={c} className="popup-item">
                        {c}
                      </AutocompleteItem>
                    ))}
                  </AutocompleteList>
                </AutocompleteContent>
              </Autocomplete>
            </Field>
            <Field label="Budget type">
              <SelectBox value={form.budget_type} onValueChange={(v) => set('budget_type', v)} options={BUDGET_TYPES} />
            </Field>
            {hourly ? (
              <>
                <Field label="Hourly rate" hint="Optional — what one hour is billed at.">
                  <DecimalInput value={form.hourly_rate} onChange={(v) => set('hourly_rate', v)} />
                </Field>
                <Field
                  label="Budgeted hours"
                  hint={
                    hourlyTotal != null && currencyOk
                      ? `≈ ${formatMoney(hourlyTotal, form.currency.trim().toUpperCase())} in total`
                      : 'Optional — estimated or agreed hours.'
                  }
                >
                  <DecimalInput value={form.budget_hours} onChange={(v) => set('budget_hours', v)} />
                </Field>
              </>
            ) : (
              <Field label="Budget" hint="Optional — total contract value.">
                <DecimalInput value={form.budget} onChange={(v) => set('budget', v)} />
              </Field>
            )}
            <FieldSet className="field span-2">
              <FieldLegend className="field-label">Color</FieldLegend>
              <ColorPicker className="color-picker" aria-label="Project color" format="hex" value={form.color} onValueChange={(v) => set('color', v)}>
                <ColorPickerSwatches className="swatches" aria-label="Preset colors">
                  {COLORS.map((c) => (
                    <ColorPickerSwatchItem key={c} value={c} className="swatch" />
                  ))}
                </ColorPickerSwatches>
                <Popover>
                  <PopoverTrigger className="custom-color" aria-label="Custom color">
                    <ColorPickerSwatch className="swatch-preview" />
                    Custom…
                  </PopoverTrigger>
                  <PopoverContent className="popup color-popup" side="bottom" align="start" sideOffset={6}>
                    <PopoverTitle className="sr-only">Custom color</PopoverTitle>
                    <ColorPickerArea className="color-area">
                      <ColorPickerAreaThumb className="color-thumb" />
                    </ColorPickerArea>
                    <ColorPickerSlider channel="hue" className="color-slider">
                      <ColorPickerSliderThumb className="color-thumb" />
                    </ColorPickerSlider>
                    <ColorPickerInput aria-label="Hex color" className="color-input" />
                  </PopoverContent>
                </Popover>
              </ColorPicker>
            </FieldSet>
            <div className="field span-2">
              <span className="field-label">Description</span>
              <MarkdownEditor label="Description" value={form.description} onChange={(v) => set('description', v)} rows={6} placeholder="Scope, links, contacts…" />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          {project && onDeleted && (
            <Button className="btn btn-danger-ghost" onClick={() => void remove()} disabled={busy}>
              Delete project
            </Button>
          )}
          <div className="spacer" />
          <DialogClose className="btn">Cancel</DialogClose>
          <Button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
