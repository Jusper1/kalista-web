import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Card, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { tgl } from '@/lib/format'

interface Row {
  label: string
  jumlah: number
}
interface Overview {
  bulan: number
  event: { dibuat: number; selesai: number; dijadwal_ulang: number; dibatalkan: number }
  tren_event_selesai: Row[]
  distribusi_durasi: Row[]
  jenis_populer: Row[]
  per_lokasi: Row[]
  kepadatan_hari: Row[]
  tugas: { selesai: number; tepat_waktu: number }
}

function Bars({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.jumlah))
  return (
    <div className="space-y-2">
      {rows.length === 0 && <p className="text-sm text-slate-500">Belum ada data.</p>}
      {rows.map((r) => (
        <div key={r.label} className="text-sm">
          <div className="mb-0.5 flex justify-between">
            <span>{r.label}</span>
            <span className="text-slate-500">{r.jumlah}</span>
          </div>
          <div className="h-2 rounded bg-slate-100">
            <div className="h-2 rounded bg-brand" style={{ width: `${(r.jumlah / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Line({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">Belum ada event selesai pada periode ini.</p>
  const W = 600
  const H = 180
  const max = Math.max(1, ...rows.map((r) => r.jumlah))
  const x = (i: number) => (rows.length === 1 ? W / 2 : (i / (rows.length - 1)) * W)
  const y = (v: number) => H - (v / max) * (H - 10) - 5
  const pts = rows.map((r, i) => `${x(i)},${y(r.jumlah)}`).join(' ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <polyline fill="none" stroke="#00797e" strokeWidth="2" points={pts} />
        {rows.map((r, i) => (
          <circle key={r.label} cx={x(i)} cy={y(r.jumlah)} r="3" fill="#00797e">
            <title>
              {tgl(r.label)}: {r.jumlah}
            </title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-xs text-slate-500">
        <span>{tgl(rows[0]!.label)}</span>
        <span>{tgl(rows[rows.length - 1]!.label)}</span>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { me } = useAuth()
  const [bulan, setBulan] = useState('5')
  const q = useQuery({
    queryKey: ['dashboard', bulan],
    queryFn: () => get<Overview>('/api/dashboard/overview', { bulan }),
  })
  const d = q.data

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Halo, ${me?.name ?? ''}`}
        subtitle={`${me?.jabatan ?? ''} · Analitik Admin`}
        actions={
          <Select value={bulan} onChange={(e) => setBulan(e.target.value)} className="!w-auto text-slate-800">
            {[1, 3, 5, 6, 12].map((n) => (
              <option key={n} value={n}>
                {n} Bulan
              </option>
            ))}
          </Select>
        }
      />
      {q.isLoading && <Spinner />}
      {d && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Event Dibuat" value={d.event.dibuat} />
            <Stat label="Event Selesai" value={d.event.selesai} />
            <Stat label="Event Dijadwal Ulang" value={d.event.dijadwal_ulang} />
            <Stat label="Event Dibatalkan" value={d.event.dibatalkan} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 font-semibold">Tren Event Selesai</h3>
              <Line rows={d.tren_event_selesai} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold">Distribusi Event per Durasi</h3>
              <Bars rows={d.distribusi_durasi} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold">Jenis Event Terpopuler</h3>
              <Bars rows={d.jenis_populer} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold">Meeting per Lokasi</h3>
              <Bars rows={d.per_lokasi} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold">Kepadatan Jadwal per Hari</h3>
              <Bars rows={d.kepadatan_hari} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold">Ketepatan Waktu Tugas</h3>
              <p className="text-3xl font-semibold">
                {d.tugas.tepat_waktu}
                <span className="text-base font-normal text-slate-500"> dari {d.tugas.selesai} tugas selesai tepat waktu</span>
              </p>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
