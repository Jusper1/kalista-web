import { useMemo } from 'react'
import { iso } from '@/lib/format'
import { hariSingkat, kategoriEvent, menitDari } from '@/lib/jadwal'
import type { EventItem } from '@/lib/jadwal'

const TINGGI_JAM = 52

/** Bagi event yang bertabrakan waktu ke beberapa kolom sejajar. */
function tataKolom(evs: EventItem[]) {
  const items = evs
    .map((e) => ({ e, s: menitDari(e.jam_mulai)!, f: Math.max(menitDari(e.jam_selesai) ?? 0, menitDari(e.jam_mulai)! + 30) }))
    .sort((a, b) => a.s - b.s || b.f - a.f)
  const out: { e: EventItem; s: number; f: number; col: number; cols: number }[] = []
  let grup: typeof out = []
  let akhir = -1
  const tutup = () => {
    const cols = Math.max(1, ...grup.map((g) => g.col + 1))
    grup.forEach((g) => out.push({ ...g, cols }))
    grup = []
  }
  for (const it of items) {
    if (grup.length && it.s >= akhir) {
      tutup()
      akhir = -1
    }
    const dipakai = grup.filter((g) => g.f > it.s).map((g) => g.col)
    let col = 0
    while (dipakai.includes(col)) col++
    grup.push({ ...it, col, cols: 1 })
    akhir = Math.max(akhir, it.f)
  }
  tutup()
  return out
}

/** Tampilan per jam untuk Minggu (banyak hari) dan Hari (satu hari). */
export default function TimeGrid({
  days,
  events,
  jumlahTim,
  hariIni,
  onSelect,
  onKosong,
}: {
  days: Date[]
  events: EventItem[]
  jumlahTim: number
  hariIni: string
  onSelect: (e: EventItem) => void
  onKosong?: (tanggal: string) => void
}) {
  const aktif = events.filter((e) => e.status !== 'dibatalkan')
  const { mulai, akhir } = useMemo(() => {
    const jam = aktif.filter((e) => e.jam_mulai)
    const lo = Math.min(8, ...jam.map((e) => Math.floor(menitDari(e.jam_mulai)! / 60)))
    const hi = Math.max(17, ...jam.map((e) => Math.ceil((menitDari(e.jam_selesai) ?? menitDari(e.jam_mulai)! + 60) / 60)))
    return { mulai: Math.max(0, lo), akhir: Math.min(24, hi + 1) }
  }, [aktif])
  const jamList = Array.from({ length: akhir - mulai }, (_, i) => mulai + i)
  const tinggi = (akhir - mulai) * TINGGI_JAM
  const kolom = `56px repeat(${days.length}, minmax(0, 1fr))`

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <div className="min-w-[640px]">
        <div className="grid border-b border-slate-200 bg-slate-50" style={{ gridTemplateColumns: kolom }}>
          <div />
          {days.map((d) => {
            const k = iso(d)
            return (
              <div key={k} className="px-2 py-2 text-center text-xs text-slate-500">
                {hariSingkat(d)}{' '}
                <span className={k === hariIni ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand font-semibold text-white' : 'font-semibold text-slate-800'}>
                  {d.getDate()}
                </span>
              </div>
            )
          })}
        </div>

        {aktif.some((e) => !e.jam_mulai) && (
          <div className="grid border-b border-slate-200" style={{ gridTemplateColumns: kolom }}>
            <div className="px-1 py-1.5 text-right text-[10px] text-slate-400">Seharian</div>
            {days.map((d) => (
              <div key={iso(d)} className="space-y-0.5 border-l border-slate-100 p-1">
                {aktif.filter((e) => !e.jam_mulai && e.tanggal.slice(0, 10) === iso(d)).map((e) => {
                  const w = kategoriEvent(e, jumlahTim).warna
                  return (
                    <button key={e.id} onClick={() => onSelect(e)} className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium" style={{ backgroundColor: `${w}1f`, color: w, borderLeft: `3px solid ${w}` }}>
                      {e.judul}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        )}

        <div className="grid" style={{ gridTemplateColumns: kolom }}>
          <div className="relative" style={{ height: tinggi }}>
            {jamList.map((j) => (
              <div key={j} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400" style={{ top: (j - mulai) * TINGGI_JAM + 8 }}>
                {String(j).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {days.map((d) => {
            const k = iso(d)
            const evs = aktif.filter((e) => e.jam_mulai && e.tanggal.slice(0, 10) === k)
            return (
              <div
                key={k}
                className={`relative border-l border-slate-100 ${onKosong ? 'cursor-pointer' : ''}`}
                style={{ height: tinggi }}
                onClick={() => onKosong?.(k)}
              >
                {jamList.map((j) => (
                  <div key={j} className="absolute inset-x-0 border-t border-slate-100" style={{ top: (j - mulai) * TINGGI_JAM }} />
                ))}
                {tataKolom(evs).map(({ e, s, f, col, cols }) => {
                  const w = kategoriEvent(e, jumlahTim).warna
                  return (
                    <button
                      key={e.id}
                      onClick={(ev) => {
                        ev.stopPropagation()
                        onSelect(e)
                      }}
                      className="absolute overflow-hidden rounded-md px-1.5 py-1 text-left text-[11px] leading-tight shadow-sm"
                      style={{
                        top: ((s - mulai * 60) / 60) * TINGGI_JAM + 1,
                        height: Math.max(22, ((f - s) / 60) * TINGGI_JAM - 2),
                        left: `calc(${(col / cols) * 100}% + 2px)`,
                        width: `calc(${100 / cols}% - 4px)`,
                        backgroundColor: `${w}22`,
                        color: w,
                        borderLeft: `3px solid ${w}`,
                      }}
                    >
                      <span className="block truncate font-semibold">{e.judul}</span>
                      <span className="block truncate opacity-80">{e.jam_mulai?.slice(0, 5)}–{e.jam_selesai?.slice(0, 5)}</span>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}