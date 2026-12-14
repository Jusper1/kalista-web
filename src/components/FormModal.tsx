import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '@/lib/api'
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from './ui'

export interface FieldDef {
  name: string
  label: string
  type: 'text' | 'number' | 'textarea' | 'select' | 'checkbox' | 'date' | 'color'
  required?: boolean
  hint?: string
  placeholder?: string
  min?: number
  max?: number
  options?: { value: string | number | boolean; label: string }[]
  /** Nilai bawaan saat form dibuka untuk data baru. */
  defaultValue?: unknown
}

type Values = Record<string, unknown>

interface Props {
  title: string
  fields: FieldDef[]
  initial?: Values | null
  submitLabel?: string
  onSubmit: (payload: Values) => Promise<unknown>
  onClose: () => void
}

/** Ubah isian form menjadi payload API: kosong -> null, number -> Number, select angka/boolean -> tipe aslinya. */
function toPayload(fields: FieldDef[], v: Values): Values {
  const out: Values = {}
  for (const f of fields) {
    const raw = v[f.name]
    if (f.type === 'checkbox') out[f.name] = !!raw
    else if (f.type === 'number') out[f.name] = raw === '' || raw == null ? null : Number(raw)
    else if (f.type === 'select') {
      if (raw === '' || raw == null) out[f.name] = null
      else {
        const opt = f.options?.find((o) => String(o.value) === String(raw))
        if (typeof opt?.value === 'boolean') out[f.name] = String(raw) === 'true'
        else out[f.name] = typeof opt?.value === 'number' ? Number(raw) : String(raw)
      }
    } else {
      const s = String(raw ?? '').trim()
      out[f.name] = s === '' && !f.required ? null : s
    }
  }
  return out
}

export default function FormModal({ title, fields, initial, submitLabel = 'Simpan', onSubmit, onClose }: Props) {
  const [v, setV] = useState<Values>(() =>
    Object.fromEntries(
      fields.map((f) => [
        f.name,
        initial?.[f.name] ?? f.defaultValue ?? (f.type === 'checkbox' ? false : ''),
      ]),
    ),
  )
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name: string, val: unknown) => setV((p) => ({ ...p, [name]: val }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await onSubmit(toPayload(fields, v))
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {err && <ErrorBox msg={err} />}
        {fields.map((f) => {
          const val = v[f.name]
          const common = { required: f.required }
          let input
          switch (f.type) {
            case 'textarea':
              input = <Textarea rows={3} value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} {...common} />
              break
            case 'select':
              input = (
                <Select value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} {...common}>
                  <option value="">— Pilih —</option>
                  {f.options?.map((o) => (
                    <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
                  ))}
                </Select>
              )
              break
            case 'checkbox':
              return (
                <label key={f.name} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!val} onChange={(e) => set(f.name, e.target.checked)} />
                  {f.label}
                </label>
              )
            case 'color':
              input = <input type="color" className="h-9 w-16 rounded border border-slate-300" value={String(val || '#00797e')} onChange={(e) => set(f.name, e.target.value)} />
              break
            default:
              input = (
                <Input
                  type={f.type}
                  value={String(val ?? '')}
                  min={f.min}
                  max={f.max}
                  placeholder={f.placeholder}
                  onChange={(e) => set(f.name, e.target.value)}
                  {...common}
                />
              )
          }
          return (
            <Field key={f.name} label={f.label + (f.required ? ' *' : '')} hint={f.hint}>
              {input}
            </Field>
          )
        })}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button disabled={busy}>{busy ? 'Menyimpan…' : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  )
}