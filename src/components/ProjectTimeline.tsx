import { addDays } from '@/lib/jadwal'
import { iso, tglSingkat } from '@/lib/format'
import { hariAntara, rentangSd } from '@/lib/project'
import type { Phase } from '@/lib/project'

export default function ProjectTimeline({ phases, hariIni }: { phases: Phase[]; hariIni: string }) {
  const ada = phases.filter((p) => p.tanggal_mulai && p.tanggal_selesai)
  if (ada.length === 0) return <p className="py-8 text-center text-sm text-slate-500">Isi tanggal phase untuk melihat timeline.</p>

  const awal = ada.map((p) => p.tanggal_mulai!.slice(0, 10)).sort()[0]!
  const akhir = ada.map((p) => p.tanggal_selesai!.slice(0, 10)).sort().slice(-1)[0]!
  const total = Math.max(1, hariAntara(awal, akhir) + 1)
  const pos = (d: string) => (Math.min(Math.max(hariAntara(awal, d), 0), total) / total) * 100
  const todayPct = hariAntara(awal, hariIni) >= 0 && hariAntara(awal, hariIni) <= total ? pos(hariIni) : null

  const ticks = Array.from({ length: Math.ceil(total / 7) }, (_, i) => iso(addDays(new Date(awal + 'T00:00'), i * 7)))

  return (
    <div className="grid grid-cols-[180px_1fr] gap-x-4 text-[13px]">
      <div />
      <div className="relative h-6 text-xs text-slate-500">
        {ticks.map((t) => <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pos(t)}%` }}>{tglSingkat(t)}</span>)}
      </div>
      {ada.map((p) => {
        const l = pos(p.tanggal_mulai!.slice(0, 10))
        const w = Math.max(1.5, pos(p.tanggal_selesai!.slice(0, 10)) - l + 100 / total)
        const sel = p.status === 'selesai'
        const jal = p.status === 'berjalan'
        return (
          <div key={p.id} className="contents">
            <div className="border-t border-slate-100 py-3 pr-2">
              <div className="truncate font-semibold text-slate-800">{p.nama_phase}</div>
              <div className="truncate text-xs text-slate-500">Phase {p.urutan}, {rentangSd(p.tanggal_mulai, p.tanggal_selesai)}</div>
            </div>
            <div className="relative border-t border-slate-100">
              <div
                className={`absolute top-1/2 h-3.5 -translate-y-1/2 rounded-full ${sel || jal ? 'bg-brand' : 'border border-slate-300 bg-white'}`}
                style={{ left: `${l}%`, width: `${Math.min(w, 100 - l)}%` }}
                title={`${p.nama_phase}: ${rentangSd(p.tanggal_mulai, p.tanggal_selesai)}`}
              />
              {jal && <div className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-r-full bg-white/35" style={{ left: `${l + Math.min(w, 100 - l) * 0.75}%`, width: `${Math.min(w, 100 - l) * 0.25}%` }} />}
            </div>
          </div>
        )
      })}
      {todayPct != null && (
        <>
          <div />
          <div className="relative h-6">
            <span className={`absolute whitespace-nowrap text-xs font-medium text-brand ${todayPct > 85 ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: `${todayPct}%` }}>Hari ini, {tglSingkat(hariIni)}</span>
          </div>
        </>
      )}
    </div>
  )
}