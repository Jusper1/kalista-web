import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Button, ErrorBox, Field, HeaderIconButton, Input, Notice, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import { iso, jam, tgl, tglPanjang } from '@/lib/format'
import type { EventItem } from '@/lib/jadwal'
import type { MomData } from './MomDetail'

interface EventLite { id: number; judul: string; tanggal: string; jam_mulai: string | null; jam_selesai: string | null; status: string }
interface Keputusan { keputusan: string; pic_id: string; tenggat: string }
type Hadir = 'hadir' | 'izin' | 'tidak_hadir'
const SIKLUS: Record<Hadir, Hadir> = { hadir: 'izin', izin: 'tidak_hadir', tidak_hadir: 'hadir' }
const LABEL: Record<Hadir, string> = { hadir: 'Hadir', izin: 'Izin', tidak_hadir: 'Tidak hadir' }

/** Dipakai untuk "Buat MoM" (/mom/baru) dan "Ubah MoM" (/mom/:id/ubah). */
export default function MomForm() {
  const { id } = useParams()
  const mom = useQuery({ queryKey: ['mom', id], queryFn: () => get<MomData>(`/api/mom/${id}`), enabled: !!id })
  if (!id) return <MomFormBody />
  if (mom.isLoading) return <Spinner />
  if (mom.isError || !mom.data) return <ErrorBox msg={errorMessage(mom.error)} />
  return <MomFormBody key={mom.data.id} mom={mom.data} />
}

function MomFormBody({ mom }: { mom?: MomData }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me } = useAuth()
  const id = mom?.id
  const editing = !!mom

  const [eventId, setEventId] = useState(() => new URLSearchParams(window.location.search).get('event_id') ?? '')
  const [agenda, setAgenda] = useState(mom?.agenda ?? '')
  const [pembahasan, setPembahasan] = useState((mom?.pembahasan ?? []).join('\n'))
  const [hadir, setHadir] = useState<Record<number, Hadir>>(() => Object.fromEntries((mom?.peserta ?? []).map((p) => [p.user_id, p.status_kehadiran as Hadir])))
  const [kep, setKep] = useState<Keputusan[]>(() => (mom?.keputusan ?? []).map((k) => ({ keputusan: k.keputusan, pic_id: String(k.pic_id), tenggat: k.tenggat })))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [hariIni] = useState(() => iso(new Date()))

  const events = useQuery({
    queryKey: ['events-untuk-mom'],
    enabled: !editing,
    queryFn: () => get<EventLite[]>('/api/events', { dari: iso(new Date(Date.now() - 60 * 864e5)), sampai: iso(new Date(Date.now() + 7 * 864e5)) }),
  })
  // Saat mengubah MoM yang belum punya data kehadiran, daftar peserta diambil dari event-nya.
  const momTanpaPeserta = editing && (mom?.peserta ?? []).length === 0
  const eventUntukPeserta = editing ? String(mom?.event_id ?? '') : eventId
  const detail = useQuery({
    queryKey: ['event', eventUntukPeserta],
    queryFn: () => get<EventItem>(`/api/events/${eventUntukPeserta}`),
    enabled: !!eventUntukPeserta && (!editing || momTanpaPeserta),
  })
  const ev = detail.data

  const peserta = useMemo(
    () => (editing && !momTanpaPeserta ? (mom?.peserta ?? []).map((p) => ({ id: p.user_id, name: p.nama })) : (ev?.participants ?? []).map((p) => ({ id: p.id, name: p.name }))),
    [editing, momTanpaPeserta, mom, ev],
  )
  const siap = editing ? !momTanpaPeserta || !!ev : !!ev

  // Info rapat (hanya baca): dari MoM yang diedit atau dari event terpilih.
  const info = editing
    ? { tanggal: mom!.tanggal, mulai: mom!.jam_mulai, selesai: mom!.jam_selesai, tempat: mom!.tempat, notulen: mom!.notulen_nama, judul: mom!.judul_event }
    : { tanggal: ev?.tanggal.slice(0, 10) ?? '', mulai: ev?.jam_mulai ?? null, selesai: ev?.jam_selesai ?? null, tempat: ev?.nama_lokasi ?? ev?.link_online ?? null, notulen: me?.name ?? '', judul: ev?.judul ?? '' }
  const waktu = info.mulai ? `${jam(info.mulai)} s.d. ${jam(info.selesai)} WIB` : ev || editing ? 'Seharian' : ''
  const statusHadir = (uid: number): Hadir => hadir[uid] ?? 'hadir'
  const jmlIzin = peserta.filter((p) => statusHadir(p.id) !== 'hadir').length

  const simpan = async (bagikan: boolean) => {
    setErr('')
    if (!editing && !eventId) return setErr('Pilih meeting terkait terlebih dahulu')
    if (bagikan && !confirm('Simpan dan bagikan MoM ke semua peserta? Setelah dibagikan MoM tidak bisa diubah lagi.')) return
    setBusy(true)
    try {
      const body = {
        event_id: mom ? mom.event_id : Number(eventId),
        agenda: agenda.trim(),
        pembahasan: pembahasan.split('\n').map((x) => x.trim()).filter(Boolean),
        kehadiran: peserta.map((p) => ({ user_id: p.id, status_kehadiran: statusHadir(p.id) })),
        keputusan: kep.filter((k) => k.keputusan.trim() && k.pic_id && k.tenggat).map((k) => ({ keputusan: k.keputusan.trim(), pic_id: Number(k.pic_id), tenggat: k.tenggat })),
      }
      let momId = id
      if (editing) await send('put', `/api/mom/${id}`, body)
      else momId = (await send<{ id: number }>('post', '/api/mom', body)).id
      if (bagikan) await send('post', `/api/mom/${momId}/share`)
      await qc.invalidateQueries({ queryKey: ['mom'] })
      nav(`/mom/${momId}`)
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  const back = editing ? `/mom/${id}` : '/mom'
  const terkunci = !!mom && mom.status !== 'draft'
  const kartu = 'rounded-2xl bg-slate-100/70 p-5'
  const dalam = 'rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70'
  const baca = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700'
  const setK = (i: number, p: Partial<Keputusan>) => setKep(kep.map((x, j) => (j === i ? { ...x, ...p } : x)))

  return (
    <div>
      <PageHeader
        title={editing ? 'Ubah MoM' : 'Buat MoM'}
        subtitle={<>{editing ? info.judul : 'Pilih meeting dulu, info rapat dan peserta akan terisi otomatis'} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={<HeaderIconButton icon="arrowLeft" label="Kembali" onClick={() => nav(back)} />}
      />
      {err && <div className="mb-4"><ErrorBox msg={err} /></div>}
      {terkunci && <div className="mb-4"><ErrorBox msg="MoM yang sudah dibagikan tidak bisa diubah lagi." /></div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className={kartu}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-800">Form MoM</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700"><i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Draft</span>
          </div>
          <div className={dalam}>
            <div className="space-y-4 p-5">
              <div><h3 className="text-[15px] font-semibold text-slate-800">Info rapat</h3><p className="text-xs text-slate-500">Terisi otomatis dari meeting yang dipilih</p></div>
              <Field label="Meeting terkait">
                {editing ? <div className={baca}>{info.judul}, {tgl(info.tanggal)}</div> : (
                  <Select value={eventId} onChange={(e) => { setEventId(e.target.value); setHadir({}) }} required>
                    <option value="">Pilih meeting</option>
                    {events.data?.filter((x) => x.status !== 'dibatalkan').map((x) => <option key={x.id} value={x.id}>{x.judul}, {tgl(x.tanggal)} · {jam(x.jam_mulai)}</option>)}
                  </Select>
                )}
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Tanggal"><div className={baca}>{info.tanggal ? tgl(info.tanggal) : '—'}</div></Field>
                <Field label="Waktu"><div className={baca}>{waktu || '—'}</div></Field>
                <Field label="Tempat"><div className={baca}>{info.tempat ?? '—'}</div></Field>
              </div>
              {(events.isLoading || (!!eventId && detail.isLoading)) && <Spinner />}
              {siap && (
                <>
                  <Field label="Agenda"><Textarea rows={2} value={agenda} onChange={(e) => setAgenda(e.target.value)} disabled={terkunci} placeholder="Agenda singkat rapat" /></Field>
                  <Field label="Notulen"><div className={baca}>{info.notulen || '—'}</div></Field>
                </>
              )}
            </div>

            {siap && (
              <>
                <div className="space-y-3 border-t border-slate-100 p-5">
                  <div><h3 className="text-[15px] font-semibold text-slate-800">Peserta rapat</h3><p className="text-xs text-slate-500">{peserta.length} orang diundang di meeting ini. Klik nama untuk mengubah status kehadiran</p></div>
                  {peserta.length === 0 && <p className="text-[13px] text-slate-500">Meeting ini belum punya peserta.</p>}
                  <div className="flex flex-wrap gap-2">
                    {peserta.map((p) => {
                      const st = statusHadir(p.id)
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={terkunci}
                          onClick={() => setHadir({ ...hadir, [p.id]: SIKLUS[st] })}
                          className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[13px] transition ${st === 'hadir' ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : st === 'izin' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-red-200 bg-red-50 text-red-700'}`}
                          title="Klik untuk mengganti: Hadir → Izin → Tidak hadir"
                        >
                          <Avatar nama={p.name} size="sm" />
                          <span className="font-medium">{p.name}</span>
                          <span className="text-xs opacity-70">{LABEL[st]}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 p-5">
                  <div><h3 className="text-[15px] font-semibold text-slate-800">Pembahasan</h3><p className="text-xs text-slate-500">Tulis poin per baris, nanti jadi daftar bernomor di dokumen</p></div>
                  <Field label="Isi pembahasan"><Textarea rows={6} value={pembahasan} onChange={(e) => setPembahasan(e.target.value)} disabled={terkunci} placeholder={'1. Progres sprint 3…\n2. Demo alur request invoice…'} /></Field>
                </div>

                <div className="space-y-3 border-t border-slate-100 p-5">
                  <div><h3 className="text-[15px] font-semibold text-slate-800">Kesimpulan / keputusan</h3><p className="text-xs text-slate-500">Setiap keputusan wajib punya PIC dan tenggat</p></div>
                  {kep.length > 0 && (
                    <div className="hidden gap-3 px-0.5 text-xs text-slate-500 sm:grid sm:grid-cols-[1fr_170px_150px_24px]"><span>Keputusan</span><span>PIC</span><span>Tenggat</span><span /></div>
                  )}
                  {kep.map((k, i) => (
                    <div key={i} className="grid items-center gap-3 sm:grid-cols-[1fr_170px_150px_24px]">
                      <Input value={k.keputusan} onChange={(e) => setK(i, { keputusan: e.target.value })} disabled={terkunci} placeholder="Keputusan" aria-label={`Keputusan ${i + 1}`} />
                      <Select value={k.pic_id} onChange={(e) => setK(i, { pic_id: e.target.value })} disabled={terkunci} aria-label={`PIC ${i + 1}`}>
                        <option value="">PIC…</option>
                        {peserta.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </Select>
                      <Input type="date" value={k.tenggat} min={hariIni} onChange={(e) => setK(i, { tenggat: e.target.value })} disabled={terkunci} aria-label={`Tenggat ${i + 1}`} />
                      <button type="button" disabled={terkunci} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus keputusan ${i + 1}`} onClick={() => setKep(kep.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
                    </div>
                  ))}
                  {kep.length === 0 && <p className="text-[13px] text-slate-500">Belum ada keputusan. Baris yang PIC atau tenggatnya kosong tidak ikut disimpan.</p>}
                  <button type="button" disabled={terkunci} onClick={() => setKep([...kep, { keputusan: '', pic_id: '', tenggat: '' }])} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"><Icon name="plus" size={14} /> Tambah keputusan</button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                  <span className="text-xs text-slate-500">Peserta dapat notifikasi saat MoM dibagikan</span>
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" onClick={() => nav(back)}>Batal</Button>
                    <button type="button" disabled={busy || terkunci} onClick={() => simpan(false)} className="rounded-lg bg-[#d6efec] px-4 py-2.5 text-sm font-medium text-brand hover:bg-[#c3e8e4] disabled:opacity-60">{busy ? 'Menyimpan…' : 'Simpan draft'}</button>
                    <Button type="button" disabled={busy || terkunci} onClick={() => simpan(true)}>Simpan & bagikan</Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        <div className="space-y-5">
          <section className={kartu}>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold text-slate-800">Pratinjau dokumen</h2><span className="text-xs text-slate-500">Template MoM KUT</span></div>
            <div className={`${dalam} space-y-3 p-4`}>
              <div className="rounded border border-slate-300 text-[10px] leading-snug text-slate-600">
                <div className="grid grid-cols-[1fr_2fr] border-b border-slate-300">
                  <div className="border-r border-slate-300 p-2 text-center font-semibold uppercase text-slate-700">Kinarya Utama Teknik</div>
                  <div className="p-2 text-center text-[12px] font-semibold text-slate-800">Minutes of Meeting</div>
                </div>
                <div className="grid grid-cols-2 border-b border-slate-300">
                  <div className="border-r border-slate-300 p-2"><b className="block text-slate-700">Tanggal, Waktu</b>{info.tanggal ? `${tgl(info.tanggal)}${info.mulai ? `, ${jam(info.mulai)}` : ''}` : '—'}</div>
                  <div className="p-2"><b className="block text-slate-700">Tempat</b>{info.tempat ?? '—'}</div>
                </div>
                {([['Agenda', agenda || '—'], ['Peserta', `${peserta.length} orang${jmlIzin ? `, ${jmlIzin} berhalangan` : ''}`], ['Notulen', info.notulen || '—']] as const).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[64px_1fr] border-b border-slate-300"><b className="border-r border-slate-300 p-2 text-slate-700">{k}</b><span className="p-2">{v}</span></div>
                ))}
                <div className="border-b border-slate-300 bg-slate-100 p-1.5 text-center font-semibold text-slate-700">PEMBAHASAN</div>
                <div className="space-y-1 border-b border-slate-300 p-2">{(pembahasan.split('\n').filter(Boolean).slice(0, 3)).map((l, i) => <div key={i} className="truncate">{i + 1}. {l.replace(/^\d+[.)]\s*/, '')}</div>)}{!pembahasan.trim() && <div className="h-6 rounded bg-slate-100" />}</div>
                <div className="border-b border-slate-300 bg-slate-100 p-1.5 text-center font-semibold text-slate-700">KESIMPULAN/KEPUTUSAN</div>
                <div className="space-y-1 p-2">{kep.filter((k) => k.keputusan).slice(0, 3).map((k, i) => <div key={i} className="truncate">• {k.keputusan}</div>)}{!kep.some((k) => k.keputusan) && <div className="h-6 rounded bg-slate-100" />}</div>
              </div>
              <button
                type="button"
                disabled={!editing}
                onClick={() => download(`/api/mom/${id}/download`, `mom-${id}.docx`).catch((e) => setErr(errorMessage(e)))}
                className="w-full rounded-lg bg-[#d6efec] py-2.5 text-sm font-medium text-brand hover:bg-[#c3e8e4] disabled:cursor-not-allowed disabled:opacity-60"
                title={editing ? 'Unduh .docx versi tersimpan' : 'Simpan draft dulu untuk mengunduh'}
              >
                Unduh .docx
              </button>
              <p className="text-xs text-slate-500">Isi form langsung masuk ke template, tanda tangan peserta tetap di kertas.{!editing && ' Simpan draft dulu untuk mengunduh.'}</p>
            </div>
          </section>

          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Siapa yang bisa melihat</h2>
            <div className={`${dalam} space-y-3 p-4`}>
              {peserta.length === 0 ? <p className="text-[13px] text-slate-500">Pilih meeting untuk melihat daftar peserta.</p> : (
                <>
                  <div className="flex items-center -space-x-1.5">
                    {peserta.slice(0, 6).map((p) => <span key={p.id} className="rounded-full ring-2 ring-white"><Avatar nama={p.name} size="sm" warna /></span>)}
                    {peserta.length > 6 && <span className="pl-3 text-xs font-medium text-slate-500">+{peserta.length - 6}</span>}
                  </div>
                  <p className="text-xs text-slate-500">Hanya {peserta.length} peserta yang diundang ke {info.judul || 'meeting ini'}. Kalau ada peserta baru di meeting, aksesnya ikut bertambah.</p>
                </>
              )}
              <Notice tone="info">Notulen dan Admin bisa mengedit. Peserta lain hanya bisa melihat dan mengunduh.</Notice>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}