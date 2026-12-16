import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import { Avatar, Button, ErrorBox, HeaderIconButton, PageHeader, Select, Spinner } from '@/components/ui'
import { Icon } from '@/components/icons'
import EventDetailModal from '@/components/EventDetailModal'
import JadwalPerOrang from '@/components/JadwalPerOrang'
import TimeGrid from '@/components/TimeGrid'
import { iso, jam, namaBulan, tglPanjang } from '@/lib/format'
import { WARNA_LIBUR, WARNA_SEMUA, addDays, kategoriEvent, mulaiMinggu, rentangTahun, warnaTim } from '@/lib/jadwal'
import type { EventItem } from '@/lib/jadwal'

type View = 'bulan' | 'minggu' | 'hari' | 'orang'
const TAB: { v: View; label: string }[] = [
  { v: 'bulan', label: 'Bulan' },
  { v: 'minggu', label: 'Minggu' },
  { v: 'hari', label: 'Hari' },
  { v: 'orang', label: 'Per orang' },
]
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

/** Peserta ditampilkan sebagai avatar bertumpuk, sisanya "+N". */
function Tumpuk({ nama }: { nama: string[] }) {
  const tampil = nama.slice(0, 3)
  const sisa = nama.length - tampil.length
  return (
    <span className="flex items-center -space-x-1.5">
      {tampil.map((n) => (
        <span key={n} className="rounded-full ring-2 ring-white"><Avatar nama={n} size="sm" warna /></span>
      ))}
      {sisa > 0 && <span className="pl-2.5 text-[11px] font-medium text-slate-500">+{sisa}</span>}
    </span>
  )
}

export default function Penjadwalan() {
  const { can } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp, setSp] = useSearchParams()
  const view = (['bulan', 'minggu', 'hari', 'orang'].includes(sp.get('view') ?? '') ? sp.get('view') : 'bulan') as View
  const [cursor, setCursor] = useState(() => new Date())
  const [timId, setTimId] = useState('')
  const [sel, setSel] = useState<EventItem | null>(null)
  const tim = useOptions('tim')
  const jumlahTim = tim.data?.length ?? 0
  const [today] = useState(() => new Date())
  const hariIni = iso(today)

  const setView = (v: View) => {
    const n = new URLSearchParams(sp)
    n.set('view', v)
    setSp(n, { replace: true })
  }

  // Rentang tanggal yang ditampilkan menurut tampilan aktif.
  const { days, dari, sampai } = useMemo(() => {
    let list: Date[]
    if (view === 'bulan') {
      const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
      const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
      const s = mulaiMinggu(first)
      const e = addDays(mulaiMinggu(last), 6)
      list = Array.from({ length: Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1 }, (_, i) => addDays(s, i))
    } else if (view === 'minggu') {
      list = Array.from({ length: 7 }, (_, i) => addDays(mulaiMinggu(cursor), i))
    } else if (view === 'orang') {
      list = Array.from({ length: 5 }, (_, i) => addDays(mulaiMinggu(cursor), i))
    } else {
      list = [new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]
    }
    return { days: list, dari: iso(list[0]!), sampai: iso(list[list.length - 1]!) }
  }, [view, cursor])

  const q = useQuery({
    queryKey: ['events', dari, sampai, timId],
    queryFn: () => get<EventItem[]>('/api/events', { dari, sampai, tim_id: timId }),
  })
  const qHariIni = useQuery({
    queryKey: ['events', hariIni, hariIni, timId],
    queryFn: () => get<EventItem[]>('/api/events', { dari: hariIni, sampai: hariIni, tim_id: timId }),
  })
  const events = useMemo(() => q.data ?? [], [q.data])
  const agenda = (qHariIni.data ?? []).filter((e) => e.status !== 'dibatalkan').sort((a, b) => (a.jam_mulai ?? '').localeCompare(b.jam_mulai ?? ''))

  const byDay = useMemo(() => {
    const m = new Map<string, EventItem[]>()
    for (const e of events) {
      if (e.status === 'dibatalkan') continue
      const k = e.tanggal.slice(0, 10)
      m.set(k, [...(m.get(k) ?? []), e])
    }
    return m
  }, [events])

  // Hitung jadwal per kategori pada periode yang sedang dilihat.
  const kategori = useMemo(() => {
    const periode = events.filter((e) => e.status !== 'dibatalkan' && (view !== 'bulan' || new Date(e.tanggal.slice(0, 10) + 'T00:00').getMonth() === cursor.getMonth()))
    const hitung = new Map<string, number>()
    for (const e of periode) {
      const k = kategoriEvent(e, jumlahTim).nama
      hitung.set(k, (hitung.get(k) ?? 0) + 1)
    }
    const baku = [
      { nama: 'Semua Tim', warna: WARNA_SEMUA },
      ...(tim.data ?? []).map((t) => ({ nama: String(t.nama_tim).replace(/^Tim\s+/i, ''), warna: warnaTim(String(t.nama_tim)) })),
      { nama: 'Libur', warna: WARNA_LIBUR },
    ]
    const lain = [...hitung.keys()].filter((n) => !baku.some((b) => b.nama === n)).map((nama) => ({ nama, warna: WARNA_SEMUA }))
    return [...baku, ...lain].map((k) => ({ ...k, jumlah: hitung.get(k.nama) ?? 0 }))
  }, [events, view, cursor, tim.data, jumlahTim])

  const geser = (arah: -1 | 1) => {
    if (view === 'bulan') setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + arah, 1))
    else if (view === 'hari') setCursor(addDays(cursor, arah))
    else setCursor(addDays(cursor, arah * 7))
  }
  const judul =
    view === 'bulan' ? `${namaBulan(cursor.getMonth())} ${cursor.getFullYear()}` :
    view === 'hari' ? tglPanjang(cursor) :
    rentangTahun(days[0]!, days[days.length - 1]!)
  const bisaBuat = can('penjadwalan', 'buat')
  const buat = (tanggal?: string) => nav(tanggal ? `/penjadwalan/baru?tanggal=${tanggal}` : '/penjadwalan/baru')

  const navBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'

  const kontrol = (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
        {TAB.map((t) => (
          <button
            key={t.v}
            onClick={() => setView(t.v)}
            className={`rounded-md px-3.5 py-1.5 text-[13px] font-medium transition ${view === t.v ? 'bg-white text-brand shadow-sm ring-1 ring-brand' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Select className="!w-auto" value={timId} onChange={(e) => setTimId(e.target.value)} aria-label="Filter tim">
        <option value="">Semua Tim</option>
        {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
      </Select>
      {view === 'orang' && (
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
          <button className="px-2.5 py-2 text-slate-500 hover:text-slate-800" onClick={() => geser(-1)} aria-label="Minggu sebelumnya"><Icon name="chevronLeft" size={15} /></button>
          <span className="px-1.5 text-[13px] text-slate-700">{judul}</span>
          <button className="px-2.5 py-2 text-slate-500 hover:text-slate-800" onClick={() => geser(1)} aria-label="Minggu berikutnya"><Icon name="chevronRight" size={15} /></button>
        </div>
      )}
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Penjadwalan"
        subtitle={<>Jadwal seluruh tim IT KUT <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={q.isFetching} onClick={() => qc.invalidateQueries({ queryKey: ['events'] })} />
            {bisaBuat && (
              <Button variant="light" onClick={() => buat()}>
                <Icon name="plusCircle" size={16} /> Buat Penjadwalan
              </Button>
            )}
          </>
        }
      />

      <div className={view === 'orang' ? '' : 'grid items-start gap-5 lg:grid-cols-[1fr_300px]'}>
        <section className="rounded-2xl bg-slate-100/70 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-slate-800">{view === 'orang' ? 'Jadwal per orang' : 'Kalender Tim'}</h2>
            {kontrol}
          </div>

          {q.isError && <div className="mb-3"><ErrorBox msg={errorMessage(q.error)} /></div>}

          {view === 'orang' ? (
            <JadwalPerOrang days={days} events={events} timId={timId} onSelectEvent={setSel} hariIni={hariIni} />
          ) : (
            <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button className={navBtn} onClick={() => geser(-1)} aria-label="Sebelumnya"><Icon name="chevronLeft" size={16} /></button>
                  <button className={navBtn} onClick={() => geser(1)} aria-label="Berikutnya"><Icon name="chevronRight" size={16} /></button>
                  <h3 className="ml-2 text-base font-semibold text-slate-800">{judul}</h3>
                </div>
                <Button variant="ghost" onClick={() => setCursor(new Date())}>Hari Ini</Button>
              </div>
              {q.isLoading && <Spinner />}

              {view === 'bulan' && (
                <div className="grid grid-cols-7 overflow-hidden rounded-lg border-b border-r border-slate-200 text-xs">
                  {HARI.map((h) => <div key={h} className="border-l border-t border-slate-200 bg-slate-50/70 py-2 text-center text-slate-500">{h}</div>)}
                  {days.map((d) => {
                    const key = iso(d)
                    const evs = byDay.get(key) ?? []
                    const diBulan = d.getMonth() === cursor.getMonth()
                    return (
                      <div
                        key={key}
                        onClick={() => bisaBuat && buat(key)}
                        className={`min-h-[104px] border-l border-t border-slate-200 p-1.5 ${bisaBuat ? 'cursor-pointer hover:bg-slate-50/70' : ''}`}
                      >
                        <div className="mb-1">
                          <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] ${key === hariIni ? 'bg-brand font-semibold text-white' : diBulan ? 'text-slate-700' : 'text-slate-300'}`}>
                            {d.getDate()}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {evs.slice(0, 2).map((e) => {
                            const w = kategoriEvent(e, jumlahTim).warna
                            return (
                              <button
                                key={e.id}
                                onClick={(ev) => { ev.stopPropagation(); setSel(e) }}
                                title={e.judul}
                                className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium"
                                style={{ backgroundColor: `${w}1f`, color: w, borderLeft: `3px solid ${w}` }}
                              >
                                {e.jam_mulai ? `${jam(e.jam_mulai)} ` : ''}{e.judul}
                              </button>
                            )
                          })}
                          {evs.length > 2 && (
                            <button
                              className="px-1 text-[11px] font-medium text-brand hover:underline"
                              onClick={(ev) => { ev.stopPropagation(); setCursor(d); setView('hari') }}
                            >
                              +{evs.length - 2} lainnya
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {(view === 'minggu' || view === 'hari') && (
                <TimeGrid days={days} events={events} jumlahTim={jumlahTim} hariIni={hariIni} onSelect={setSel} onKosong={bisaBuat ? buat : undefined} />
              )}
            </div>
          )}
        </section>

        {view !== 'orang' && (
          <div className="space-y-5">
            <section className="rounded-2xl bg-slate-100/70 p-0">
              <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Agenda Hari Ini</h2>
              <div className="space-y-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200/70">
                {qHariIni.isLoading && <Spinner />}
                {qHariIni.isSuccess && agenda.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Tidak ada agenda hari ini.</p>}
                {agenda.map((e) => {
                  const k = kategoriEvent(e, jumlahTim)
                  const nama = (e.participants ?? []).map((p) => p.name)
                  return (
                    <button
                      key={e.id}
                      onClick={() => setSel(e)}
                      className="block w-full rounded-lg border-l-[3px] bg-slate-50/70 p-3 text-left hover:bg-slate-50"
                      style={{ borderColor: k.warna }}
                    >
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Icon name="clock" size={13} />
                        {e.jam_mulai ? `${jam(e.jam_mulai)} s.d. ${jam(e.jam_selesai)}` : 'Seharian'}
                      </div>
                      <div className="mt-1 text-[13.5px] font-semibold text-slate-800">{e.judul}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Icon name={e.nama_lokasi ? 'mapPin' : 'video'} size={13} />
                        <span className="truncate">{e.nama_lokasi ?? (e.link_online ? 'Online' : 'Tanpa lokasi')}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="rounded-md px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: `${k.warna}1f`, color: k.warna }}>{k.nama}</span>
                        <Tumpuk nama={nama} />
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="rounded-2xl bg-slate-100/70 p-0">
              <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Kategori Jadwal</h2>
              <ul className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
                {kategori.map((k) => (
                  <li key={k.nama} className="flex items-center gap-2.5 text-[13px]">
                    <i className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: k.warna }} />
                    <span className="flex-1 text-slate-700">{k.nama}</span>
                    <span className="text-slate-500">{k.jumlah} jadwal</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>

      {sel && <EventDetailModal ev={sel} onClose={() => setSel(null)} canEdit={can('penjadwalan', 'ubah')} />}
    </div>
  )
}