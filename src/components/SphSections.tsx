import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Field, Input, Select, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import { tgl } from '@/lib/format'
import { addDays } from '@/lib/jadwal'
import type { EventItem } from '@/lib/jadwal'
import { hariKerjaKe, hitungBiaya, hitungTimeline, itemBaru, rupiah } from '@/lib/sph'
import type { SphData, SphItem, TRow } from '@/lib/sph'

const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2))
const angka = (v: string) => Number(v.replace(/\D/g, '')) || 0

function Judul({ judul, sub }: { judul: string; sub: string }) {
  return (
    <div>
      <h3 className="text-[15px] font-semibold text-slate-800">{judul}</h3>
      <p className="text-xs text-slate-500">{sub}</p>
    </div>
  )
}

const kecil = '!py-1.5 !px-2 text-[13px]'

/** Tiga bagian form SPH: Data SPH, Rincian biaya, Timeline pengerjaan. */
export default function SphSections({ value, onChange, disabled }: { value: SphData; onChange: (d: SphData) => void; disabled?: boolean }) {
  const users = useOptions('users')
  const set = <K extends keyof SphData>(k: K, v: SphData[K]) => onChange({ ...value, [k]: v })
  const teks = (k: keyof SphData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never)

  // ── biaya
  const setItem = (i: number, p: Partial<SphItem>) => set('items', value.items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const biaya = hitungBiaya(value.items)

  // ── timeline
  const tl = value.timeline
  const setTl = (p: Partial<SphData['timeline']>) => set('timeline', { ...tl, ...p })
  const hit = useMemo(() => hitungTimeline(tl), [tl])
  const setRow = (id: string, p: Partial<TRow>) => setTl({ rows: tl.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) })
  const tambahAktivitas = () => {
    const sebelum = hit.total
    setTl({ rows: [...tl.rows, { id: uid(), kind: 'aktivitas', nama: '', mulai: tl.mode === 'mandays' ? Math.max(1, sebelum + 1) : 0, durasi: 1, tgl_mulai: '', tgl_selesai: '' }] })
  }
  const tambahGrup = () => setTl({ rows: [...tl.rows, { id: uid(), kind: 'grup', nama: '', mulai: 0, durasi: 0, tgl_mulai: '', tgl_selesai: '' }] })

  // libur (jenis event "libur") tidak dihitung sebagai hari kerja
  const mulaiHitung = tl.mode === 'mandays' ? tl.mulai : hit.awal
  const sampaiQ = mulaiHitung ? new Date(mulaiHitung + 'T00:00') : null
  const liburQ = useQuery({
    queryKey: ['libur-sph', mulaiHitung],
    queryFn: () => get<EventItem[]>('/api/events', { dari: mulaiHitung, sampai: sampaiQ ? addDays(sampaiQ, 120).toISOString().slice(0, 10) : '' }),
    enabled: !!mulaiHitung && tl.mode === 'mandays',
    retry: false,
    staleTime: 300_000,
  })
  const libur = useMemo(() => new Set((liburQ.data ?? []).filter((e) => /libur/i.test(e.nama_jenis)).map((e) => e.tanggal.slice(0, 10))), [liburQ.data])
  const selesaiHitung = tl.mode === 'mandays' ? hariKerjaKe(tl.mulai, hit.total, libur) : tl.rows.filter((r) => r.kind === 'aktivitas' && r.tgl_selesai).map((r) => r.tgl_selesai).sort().slice(-1)[0] ?? ''

  // Satuan sumbu Gantt: mandays = 1 kolom/hari-ke; rentang = harian, atau mingguan bila lebih dari 45 hari.
  const mingguan = tl.mode === 'rentang' && hit.total > 45
  const kolom = Math.max(1, mingguan ? Math.ceil(hit.total / 7) : hit.total)
  const idx = (n: number) => (mingguan ? Math.floor(n / 7) : n)
  const tmpl = `44px minmax(180px,1fr) ${tl.mode === 'mandays' ? '70px 76px' : '128px 128px'} repeat(${kolom}, 22px) 30px`

  return (
    <>
      {/* ───────── Data SPH ───────── */}
      <div className="space-y-4 border-t border-slate-100 p-5">
        <Judul judul="Data SPH" sub="SPH dibuat otomatis dari data ini dan bisa diunduh saat project masih draft" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Kepada"><Input value={value.kepada} onChange={teks('kepada')} disabled={disabled} placeholder="mis. Ibu Indri Agustina" /></Field>
          <Field label="Jabatan"><Input value={value.jabatan} onChange={teks('jabatan')} disabled={disabled} placeholder="mis. Manager HC Business Partner" /></Field>
          <Field label="Instansi atau PT"><Input value={value.instansi} onChange={teks('instansi')} disabled={disabled} placeholder="mis. Koperasi Telekomunikasi Selular (KISEL)" /></Field>
          <Field label="Nomor surat"><Input value={value.nomor_surat} onChange={teks('nomor_surat')} disabled={disabled} placeholder="mis. 1453/DIR-KUT/KPU/XII/2026" /></Field>
        </div>
        <Field label="Alamat"><Textarea rows={3} value={value.alamat} onChange={teks('alamat')} disabled={disabled} placeholder="Satu baris per alamat" /></Field>
        <Field label="Perihal"><Input value={value.perihal} onChange={teks('perihal')} disabled={disabled} placeholder="mis. Penawaran Development CR dan Penambahan Modul Aplikasi Marissa" /></Field>
        <Field label="Menindaklanjuti"><Textarea rows={3} value={value.menindaklanjuti} onChange={teks('menindaklanjuti')} disabled={disabled} placeholder="mis. Kebutuhan development CR dan penambahan modul aplikasi Marissa" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Narahubung">
            <Select value={value.narahubung} onChange={teks('narahubung')} disabled={disabled}>
              <option value="">Pilih narahubung</option>
              {value.narahubung && !users.data?.some((u) => String(u.name) === value.narahubung) && <option>{value.narahubung}</option>}
              {users.data?.map((u) => <option key={u.id} value={String(u.name)}>{String(u.name)}</option>)}
            </Select>
          </Field>
          <Field label="Penanda tangan"><Input value={value.penanda_tangan} onChange={teks('penanda_tangan')} disabled={disabled} placeholder="Nama, Jabatan (mis. Dedi Dwi Rinaldi, Direktur)" /></Field>
        </div>
      </div>

      {/* ───────── Rincian biaya ───────── */}
      <div className="space-y-3 border-t border-slate-100 p-5">
        <Judul judul="Rincian biaya" sub="Masuk ke Lampiran 1. PPN 11% dan grand total dihitung otomatis" />
        <div className="overflow-x-auto rounded-lg">
          <div className="min-w-[820px]">
            <div className="grid grid-cols-[36px_150px_1fr_56px_120px_120px_32px] gap-2 rounded-lg bg-slate-50 px-2 py-2.5 text-xs font-medium text-slate-500">
              <span>No</span><span>Service</span><span>Deskripsi</span><span>Qty</span><span className="text-right">Price</span><span className="text-right">Amount</span><span />
            </div>
            {value.items.map((it, i) => (
              <div key={i} className="grid grid-cols-[36px_150px_1fr_56px_120px_120px_32px] items-start gap-2 border-b border-slate-100 px-2 py-2.5">
                <span className="pt-2 text-[13px] text-slate-600">{i + 1}</span>
                <Textarea rows={2} className={kecil} value={it.service} onChange={(e) => setItem(i, { service: e.target.value })} disabled={disabled} aria-label={`Service ${i + 1}`} />
                <Textarea rows={3} className={kecil} value={it.deskripsi} onChange={(e) => setItem(i, { deskripsi: e.target.value })} disabled={disabled} aria-label={`Deskripsi ${i + 1}`} />
                <Input className={kecil} inputMode="numeric" value={it.qty || ''} onChange={(e) => setItem(i, { qty: angka(e.target.value) })} disabled={disabled} aria-label={`Qty ${i + 1}`} />
                <Input className={`${kecil} text-right`} inputMode="numeric" value={it.harga ? rupiah(it.harga) : ''} placeholder="Rp0" onChange={(e) => setItem(i, { harga: angka(e.target.value) })} disabled={disabled} aria-label={`Price ${i + 1}`} />
                <span className="pt-2 text-right text-[13px] text-slate-700">{rupiah((it.qty || 0) * (it.harga || 0))}</span>
                <button type="button" disabled={disabled || value.items.length === 1} onClick={() => set('items', value.items.filter((_, j) => j !== i))} className="mt-1 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-30" aria-label={`Hapus item ${i + 1}`}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
        <button type="button" disabled={disabled} onClick={() => set('items', [...value.items, itemBaru()])} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          <Icon name="plus" size={14} /> Tambah item
        </button>
        <dl className="ml-auto w-full max-w-xs space-y-2 text-[13px]">
          <div className="flex justify-between"><dt className="text-slate-500">Total</dt><dd className="text-slate-800">{rupiah(biaya.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">PPN 11%</dt><dd className="text-slate-800">{rupiah(biaya.ppn)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-2"><dt className="font-semibold text-slate-800">Grand total</dt><dd className="font-semibold text-slate-800">{rupiah(biaya.grand)}</dd></div>
        </dl>
        <Field label="Syarat dan ketentuan"><Textarea rows={3} value={value.syarat} onChange={teks('syarat')} disabled={disabled} /></Field>
      </div>

      {/* ───────── Timeline pengerjaan ───────── */}
      <div className="space-y-4 border-t border-slate-100 p-5">
        <Judul judul="Timeline pengerjaan" sub="Masuk ke Lampiran 2. Isi hari mulai dan durasi tiap aktivitas" />
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          {([['rentang', 'Rentang tanggal', 'calendar'], ['mandays', 'Mandays', 'clock']] as const).map(([m, t, ic]) => (
            <button key={m} type="button" onClick={() => setTl({ mode: m })} disabled={disabled} className={`inline-flex items-center justify-center gap-2 rounded-md py-2 text-[13px] font-medium transition ${tl.mode === m ? 'bg-white text-brand shadow-sm ring-1 ring-brand' : 'text-slate-500 hover:text-slate-700'}`}>
              <Icon name={ic} size={15} /> {t}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Perkiraan mulai">
            {tl.mode === 'mandays' ? <Input type="date" value={tl.mulai} onChange={(e) => setTl({ mulai: e.target.value })} disabled={disabled} /> : <Input readOnly value={hit.awal ? tgl(hit.awal) : 'Dihitung dari aktivitas'} />}
          </Field>
          <Field label="Perkiraan selesai">
            <Input readOnly value={selesaiHitung ? `${tgl(selesaiHitung)}, dihitung otomatis` : 'Dihitung otomatis'} />
          </Field>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <div style={{ minWidth: 560 + kolom * 22 }}>
            <div className="grid items-center gap-x-1 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-500" style={{ gridTemplateColumns: tmpl }}>
              <span>No</span><span>Aktivitas</span><span>Mulai</span><span>{tl.mode === 'mandays' ? 'Durasi' : 'Selesai'}</span>
              {Array.from({ length: kolom }, (_, i) => <span key={i} className="text-center text-[10px] font-normal">{i + 1}</span>)}
              <span />
            </div>
            {hit.rows.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-slate-500">Belum ada aktivitas. Tambahkan grup atau aktivitas di bawah.</p>}
            {hit.rows.map((r) => {
              const grup = r.kind === 'grup'
              return (
                <div key={r.id} className={`grid items-center gap-x-1 border-t border-slate-100 px-2 py-1.5 text-[13px] ${grup ? 'bg-slate-50/80 font-semibold' : ''}`} style={{ gridTemplateColumns: tmpl }}>
                  <span className="text-slate-500">{r.no}</span>
                  <div style={{ paddingLeft: grup ? r.level * 14 : r.level * 14 }}>
                    <input
                      className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 outline-none hover:border-slate-200 focus:border-brand ${grup ? 'font-semibold' : ''}`}
                      value={r.nama}
                      onChange={(e) => setRow(r.id, { nama: e.target.value })}
                      disabled={disabled}
                      placeholder={grup ? 'Nama grup' : 'Nama aktivitas'}
                      aria-label={`Nama ${grup ? 'grup' : 'aktivitas'} ${r.no}`}
                    />
                  </div>
                  {grup ? (
                    <>
                      <span className="text-xs font-normal text-slate-500">{r.start != null ? (tl.mode === 'mandays' ? `Hari ${r.start + 1}` : '') : '—'}</span>
                      <span className="text-xs font-normal text-slate-500">{r.start != null && r.end != null ? `${r.end - r.start + 1} hari` : '—'}</span>
                    </>
                  ) : tl.mode === 'mandays' ? (
                    <>
                      <input className="w-14 rounded border border-slate-200 px-1.5 py-1 text-center outline-none focus:border-brand" inputMode="numeric" value={r.mulai || ''} onChange={(e) => setRow(r.id, { mulai: angka(e.target.value) })} disabled={disabled} aria-label={`Hari mulai ${r.no}`} />
                      <div className="flex items-center gap-1">
                        <input className="w-12 rounded border border-slate-200 px-1.5 py-1 text-center outline-none focus:border-brand" inputMode="numeric" value={r.durasi || ''} onChange={(e) => setRow(r.id, { durasi: angka(e.target.value) })} disabled={disabled} aria-label={`Durasi ${r.no}`} />
                        <span className="text-xs text-slate-500">hari</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <input type="date" className="w-[124px] rounded border border-slate-200 px-1 py-1 text-xs outline-none focus:border-brand" value={r.tgl_mulai} onChange={(e) => setRow(r.id, { tgl_mulai: e.target.value, tgl_selesai: r.tgl_selesai && e.target.value > r.tgl_selesai ? e.target.value : r.tgl_selesai })} disabled={disabled} aria-label={`Tanggal mulai ${r.no}`} />
                      <input type="date" className="w-[124px] rounded border border-slate-200 px-1 py-1 text-xs outline-none focus:border-brand" min={r.tgl_mulai || undefined} value={r.tgl_selesai} onChange={(e) => setRow(r.id, { tgl_selesai: e.target.value })} disabled={disabled} aria-label={`Tanggal selesai ${r.no}`} />
                    </>
                  )}
                  {Array.from({ length: kolom }, (_, i) => {
                    const on = r.start != null && r.end != null && i >= idx(r.start) && i <= idx(r.end)
                    return <span key={i} className={`h-5 ${on ? (grup ? 'bg-brand/60' : 'bg-brand') : ''} ${i > 0 && on && i - 1 >= idx(r.start!) ? 'border-l border-white/30' : ''}`} />
                  })}
                  <div className="flex justify-end gap-0.5">
                    {grup && (
                      <button type="button" disabled={disabled} onClick={() => setRow(r.id, { sub: !r.sub })} title={r.sub ? 'Jadikan grup utama' : 'Jadikan sub-grup'} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand" aria-label={r.sub ? 'Jadikan grup utama' : 'Jadikan sub-grup'}>
                        <Icon name={r.sub ? 'chevronLeft' : 'chevronRight'} size={14} />
                      </button>
                    )}
                    <button type="button" disabled={disabled} onClick={() => setTl({ rows: tl.rows.filter((x) => x.id !== r.id) })} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus baris ${r.no}`}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-4">
            <button type="button" disabled={disabled} onClick={tambahAktivitas} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"><Icon name="plus" size={14} /> Tambah aktivitas</button>
            <button type="button" disabled={disabled} onClick={tambahGrup} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"><Icon name="plus" size={14} /> Tambah grup</button>
          </div>
          <b className="text-[13px] text-slate-800">Total {hit.total} {tl.mode === 'mandays' ? 'mandays' : 'hari'}</b>
        </div>
        <p className="rounded-lg bg-blue-50 px-3 py-2.5 text-[13px] text-blue-800">
          Hari libur dari Jenis Event tidak dihitung. Pilih Rentang tanggal kalau kolom timeline mau pakai tanggal kalender, bukan hari ke-N.
        </p>
      </div>
    </>
  )
}