import { Avatar, Badge } from '@/components/ui'
import RowMenu from '@/components/RowMenu'
import type { RowMenuItem } from '@/components/RowMenu'
import { daftarPeran, phaseTone, rentangSd, STATUS_PHASE_LABEL } from '@/lib/project'
import type { Phase } from '@/lib/project'

export default function PhaseMatrix({ phases, aksi }: { phases: Phase[]; aksi?: (p: Phase) => RowMenuItem[] }) {
  if (phases.length === 0) return <p className="px-4 py-4 text-sm text-slate-500">Belum ada phase.</p>
  const peran = daftarPeran(phases)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="text-xs font-medium text-slate-500">
            <th className="px-4 py-2.5">Phase</th>
            <th className="px-4 py-2.5">Tanggal</th>
            <th className="px-4 py-2.5">Status</th>
            {peran.map((r) => <th key={r} className="px-4 py-2.5">{r}</th>)}
            {aksi && <th className="w-10" />}
          </tr>
        </thead>
        <tbody>
          {phases.map((p) => (
            <tr key={p.id} className="border-t border-slate-100 align-top">
              <td className="px-4 py-3">
                <div className="text-xs text-slate-500">Phase {p.urutan}</div>
                <div className="text-[13px] font-semibold text-slate-800">{p.nama_phase}</div>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-[13px] text-slate-700">{rentangSd(p.tanggal_mulai, p.tanggal_selesai)}</td>
              <td className="px-4 py-3"><Badge tone={phaseTone(p.status)} dot>{STATUS_PHASE_LABEL[p.status] ?? p.status}</Badge></td>
              {peran.map((r) => {
                const orang = (p.anggota ?? []).filter((a) => a.peran === r)
                return (
                  <td key={r} className="px-4 py-3">
                    {orang.length === 0 ? (
                      <span className="text-xs text-slate-400">Belum ada</span>
                    ) : (
                      <div className="space-y-1.5">
                        {orang.map((a) => (
                          <div key={a.user_id} className="flex items-center gap-2 whitespace-nowrap text-[13px] text-slate-700">
                            <Avatar nama={a.nama} size="sm" warna />{a.nama}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                )
              })}
              {aksi && <td className="px-2 py-2.5 text-right"><RowMenu items={aksi(p)} label={`Aksi phase ${p.urutan}`} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}