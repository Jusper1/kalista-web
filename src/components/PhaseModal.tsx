import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, ErrorBox, Field, Input, Modal, Notice, Select } from '@/components/ui'
import { Icon } from '@/components/icons'
import PenerimaPicker from '@/components/PenerimaPicker'
import { PERAN_BAWAAN, STATUS_PHASE_LABEL } from '@/lib/project'
import type { Phase } from '@/lib/project'

/** Modal Tambah / Ubah Phase (dari halaman detail project), tampilannya sama dengan kartu phase di form project. */
export default function PhaseModal({
  proyekId,
  phase,
  nextUrutan,
  onClose,
}: {
  proyekId: number
  phase?: Phase
  nextUrutan: number
  onClose: () => void
}) {
  const qc = useQueryClient()
  const users = useOptions('users')
  const [nama, setNama] = useState(phase?.nama_phase ?? '')
  const [urutan, setUrutan] = useState(String(phase?.urutan ?? nextUrutan))
  const [mulai, setMulai] = useState(phase?.tanggal_mulai?.slice(0, 10) ?? '')
  const [selesai, setSelesai] = useState(phase?.tanggal_selesai?.slice(0, 10) ?? '')
  const [status, setStatus] = useState(phase?.status ?? 'belum_mulai')
  const [anggota, setAnggota] = useState<Record<string, number[]>>(() => {
    const out: Record<string, number[]> = {}
    for (const a of phase?.anggota ?? []) out[a.peran] = [...(out[a.peran] ?? []), a.user_id]
    return out
  })
  const [extra, setExtra] = useState<string[]>(() => (phase?.anggota ?? []).map((a) => a.peran).filter((r) => !PERAN_BAWAAN.includes(r)))
  const [peranBaru, setPeranBaru] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const peranList = [...new Set([...PERAN_BAWAAN, ...extra])]
  const pilihan = (users.data ?? []).map((u) => ({ id: u.id, name: String(u.name) }))
  const ids = useMemo(() => [...new Set(Object.values(anggota).flat())], [anggota])

  const bebanQ = useQuery({ queryKey: ['tim-beban'], queryFn: () => get<{ user_id: number; aktif: number }[]>('/api/tim/beban'), retry: false })
  const aktif = useMemo(() => Object.fromEntries((bebanQ.data ?? []).map((b) => [b.user_id, b.aktif])), [bebanQ.data])
  const cek = useQuery({
    queryKey: ['periksa-phase', ids.join(','), mulai, selesai],
    queryFn: () => get<{ peringatan: { pesan: string }[] }[]>('/api/tugas/periksa', { user_ids: ids.join(','), tanggal_mulai: mulai, deadline: selesai }),
    enabled: ids.length > 0 && !!mulai && !!selesai && mulai <= selesai,
    retry: false,
  })
  const peringatan = (cek.data ?? []).flatMap((x) => x.peringatan.map((w) => w.pesan))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (mulai && selesai && mulai > selesai) return setErr('Tanggal mulai tidak boleh setelah tanggal selesai')
    setBusy(true)
    const body = {
      urutan: Number(urutan),
      nama_phase: nama.trim(),
      tanggal_mulai: mulai || null,
      tanggal_selesai: selesai || null,
      status,
      anggota: Object.entries(anggota).flatMap(([peran, list]) => list.map((user_id) => ({ user_id, peran }))),
    }
    try {
      if (phase) await send('put', `/api/projects/${proyekId}/phases/${phase.id}`, body)
      else await send('post', `/api/projects/${proyekId}/phases`, body)
      await Promise.all(['project', 'project-list'].map((k) => qc.invalidateQueries({ queryKey: [k] })))
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title={phase ? `Ubah Phase ${phase.urutan}` : 'Tambah Phase'}
      subtitle="Atur tanggal, status, dan siapa yang pegang tiap peran"
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-phase" disabled={busy}>{busy ? 'Menyimpan…' : phase ? 'Simpan perubahan' : 'Simpan phase'}</Button>
        </>
      }
    >
      <form id="form-phase" onSubmit={submit} className="space-y-4">
        {err && <ErrorBox msg={err} />}
        <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
          <Field label="Nama phase"><Input value={nama} onChange={(e) => setNama(e.target.value)} required placeholder="mis. Development MVP" /></Field>
          <Field label="Urutan"><Input type="number" min={1} value={urutan} onChange={(e) => setUrutan(e.target.value)} required /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Mulai"><Input type="date" value={mulai} onChange={(e) => { setMulai(e.target.value); if (selesai && e.target.value > selesai) setSelesai(e.target.value) }} /></Field>
          <Field label="Selesai"><Input type="date" value={selesai} min={mulai || undefined} onChange={(e) => setSelesai(e.target.value)} /></Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(STATUS_PHASE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
        </div>

        <div>
          <div className="mb-2 text-[13px] font-medium text-slate-700">Tim per peran</div>
          <div className="space-y-2">
            {peranList.map((peran) => (
              <div key={peran} className="grid items-center gap-3 sm:grid-cols-[80px_1fr]">
                <span className="text-xs text-slate-500">{peran}</span>
                <PenerimaPicker users={pilihan} value={anggota[peran] ?? []} onChange={(list) => setAnggota((p) => ({ ...p, [peran]: list }))} aktif={aktif} placeholder="Tambah…" emptyPlaceholder="Pilih anggota…" />
              </div>
            ))}
          </div>
          {peranBaru !== null ? (
            <div className="mt-2 flex items-center gap-2 sm:ml-[92px]">
              <Input
                autoFocus
                className="!w-48 !py-1.5"
                placeholder="Nama peran, mis. DevOps"
                maxLength={50}
                value={peranBaru}
                onChange={(e) => setPeranBaru(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setPeranBaru(null)
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    const t = peranBaru.trim()
                    if (t && !peranList.includes(t)) setExtra([...extra, t])
                    setPeranBaru(null)
                  }
                }}
              />
              <span className="text-xs text-slate-500">Enter untuk menambah</span>
            </div>
          ) : (
            <button type="button" onClick={() => setPeranBaru('')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
              <Icon name="plus" size={13} /> Tambah peran
            </button>
          )}
        </div>

        {peringatan.length > 0 && (
          <Notice tone="warning" icon="alertTriangle">
            {peringatan.map((w, i) => <div key={i}>{w}</div>)}
          </Notice>
        )}
      </form>
    </Modal>
  )
}