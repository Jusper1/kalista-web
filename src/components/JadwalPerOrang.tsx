import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Avatar, Empty, Spinner } from '@/components/ui'
import { iso, jam } from '@/lib/format'
import { STATUS_HARI, aturLajur, hariSingkat } from '@/lib/jadwal'
import type { Avail, EventItem } from '@/lib/jadwal'

interface MemberTugas {
  id: number
  judul: string
  tanggal_mulai: string | null
  deadline: string
  diberikan_oleh_id: number
}
interface MemberLite {
  id: number
  tim_id: number | null
  jabatan: string | null
  ringkasan: { aktif: number }
  tugas_aktif: MemberTugas[]
}

type Kind = 'pm' | 'pribadi' | 'event' | 'cuti'
interface Bar {
  key: string
  label: string
  kind: Kind
  start: number
  end: number
}

const GAYA: Record<Kind, string> = {
  pm: 'border border-brand bg-white text-[#00666b]',
  pribadi: 'border border-slate-300 bg-slate-50 text-slate-600',
  event: 'bg-[#dbe7fb] text-[#1d4ed8]',
  cuti: 'bg-[#fde9c8] text-[#9a5b10]',
}

const getAvail = (tanggal: string) => get<{ data: Avail[] }>('/api/events/availability', { tanggal }).then((r) => r.data)

/** Jadwal per orang untuk satu minggu kerja: tugas, event, dan hari tidak tersedia. */
export default function JadwalPerOrang({
  days,
  events,
  timId,
  onSelectEvent,
  hariIni,
}: {
  days: Date[]
  events: EventItem[]
  timId: string
  onSelectEvent: (e: EventItem) => void
  hariIni: string
}) {
  const users = useOptions('users')
  const keys = days.map(iso)

  const member = useQueries({
    queries: (users.data ?? []).map((u) => ({
      queryKey: ['tim-anggota', u.id],
      queryFn: () => get<MemberLite>(`/api/tim/anggota/${u.id}`),
      staleTime: 60_000,
      retry: false,
    })),
  })
  const avail = useQueries({ queries: keys.map((k) => ({ queryKey: ['availability', k], queryFn: () => getAvail(k), staleTime: 60_000 })) })

  const rows = useMemo(() => {
    const out = (users.data ?? []).map((u, i) => {
      const m = member[i]?.data
      const bars: Bar[] = []

      for (const t of m?.tugas_aktif ?? []) {
        const mulai = (t.tanggal_mulai ?? t.deadline).slice(0, 10)
        const akhir = t.deadline.slice(0, 10)
        const s = keys.findIndex((k) => k >= mulai)
        let e = -1
        keys.forEach((k, idx) => k <= akhir && (e = idx))
        if (s === -1 || e === -1 || s > e) continue
        bars.push({ key: `t${t.id}`, label: t.judul, kind: t.diberikan_oleh_id === u.id ? 'pribadi' : 'pm', start: s, end: e })
      }

      for (const ev of events) {
        if (ev.status === 'dibatalkan') continue
        const ikut = ev.participants?.some((p) => p.id === u.id) || (m?.tim_id != null && ev.teams?.some((t) => t.id === m.tim_id))
        const idx = keys.indexOf(ev.tanggal.slice(0, 10))
        if (ikut && idx !== -1) bars.push({ key: `e${ev.id}`, label: ev.jam_mulai ? `${ev.judul} ${jam(ev.jam_mulai)}` : ev.judul, kind: 'event', start: idx, end: idx })
      }

      let cutiHari = 0
      let run: { st: string; s: number } | null = null
      const tutup = (endIdx: number) => {
        if (run) bars.push({ key: `a${run.s}`, label: STATUS_HARI[run.st] ?? run.st, kind: 'cuti', start: run.s, end: endIdx })
        run = null
      }
      keys.forEach((_, idx) => {
        const st = avail[idx]?.data?.find((a) => a.user_id === u.id)?.status
        const tidak = !!st && st !== 'kantor'
        if (tidak && st === 'cuti') cutiHari++
        if (tidak && run?.st === st) return
        tutup(idx - 1)
        if (tidak) run = { st: st!, s: idx }
      })
      tutup(keys.length - 1)

      return { user: u, member: m, cutiHari, bars: aturLajur(bars) }
    })
    return out
      .filter((r) => !timId || r.member?.tim_id == null || String(r.member.tim_id) === timId)
      .filter((r) => r.bars.length > 0 || r.member != null)
  }, [users.data, member, avail, events, keys, timId])

  if (users.isLoading) return <Spinner />
  if (rows.length === 0) return <Empty icon="calendarClock" title="Belum ada jadwal">Tidak ada anggota untuk filter ini.</Empty>

  const kolom = '210px repeat(' + days.length + ', minmax(0, 1fr))'
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
      <div className="overflow-x-auto">
        <div className="min-w-[860px]">
          <div className="grid pb-2 text-xs text-slate-500" style={{ gridTemplateColumns: kolom }}>
            <div className="px-2">Anggota</div>
            {days.map((d) => (
              <div key={iso(d)} className="px-2">
                {hariSingkat(d)}{' '}
                <b className={iso(d) === hariIni ? 'text-brand' : 'text-slate-800'}>{d.getDate()}</b>
              </div>
            ))}
          </div>
          {rows.map(({ user, member: m, cutiHari, bars }) => {
            const lanes = Math.max(1, ...bars.map((b) => b.lane + 1))
            const aktif = m?.ringkasan.aktif ?? null
            const padat = aktif != null && aktif >= 8
            return (
              <div key={user.id} className="grid border-t border-slate-100 py-2" style={{ gridTemplateColumns: kolom }}>
                <div className="flex items-start gap-2.5 px-2 pt-1">
                  <Avatar nama={String(user.name)} warna />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-slate-800">{String(user.name)}</div>
                    <div className={`text-xs ${padat ? 'text-red-600' : cutiHari > 0 ? 'text-amber-600' : 'text-slate-500'}`}>
                      {aktif != null ? `${aktif} tugas aktif` : 'Jadwal'}
                      {cutiHari > 0 && `, cuti ${cutiHari} hari`}
                      {padat && ', beban tinggi'}
                    </div>
                  </div>
                </div>
                <div className="relative" style={{ gridColumn: '2 / -1' }}>
                  <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                    {days.map((d) => (
                      <div key={iso(d)} className="border-l border-slate-100" />
                    ))}
                  </div>
                  <div className="relative grid gap-y-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${lanes}, 26px)` }}>
                  {bars.map((b) => {
                    const ev = b.kind === 'event' ? events.find((e) => `e${e.id}` === b.key) : undefined
                    const cls = `z-10 mx-0.5 truncate rounded-md px-2 py-1 text-left text-xs font-medium ${GAYA[b.kind]}`
                    const st = { gridColumn: `${b.start + 1} / ${b.end + 2}`, gridRow: b.lane + 1 }
                    return ev ? (
                      <button key={b.key} className={cls} style={st} title={b.label} onClick={() => onSelectEvent(ev)}>{b.label}</button>
                    ) : (
                      <div key={b.key} className={cls} style={st} title={b.label}>{b.label}</div>
                    )
                  })}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm border border-brand bg-white" /> Tugas dari PM</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm border border-slate-300 bg-slate-50" /> Tugas pribadi</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-[#dbe7fb]" /> Meeting / Event</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-[#fde9c8]" /> Cuti / WFH tidak tersedia</span>
        <span className="ml-auto">Tugas aktif yang punya tanggal mulai otomatis muncul di sini</span>
      </div>
    </div>
  )
}