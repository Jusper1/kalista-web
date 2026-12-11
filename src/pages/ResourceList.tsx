import { useState } from 'react'
import type { ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Pagination, Spinner } from '@/components/ui'
import { label, tgl } from '@/lib/format'

type Row = Record<string, unknown>

export interface Column {
  header: string
  key: string
  render?: (row: Row) => ReactNode
}

interface Props {
  title: string
  subtitle?: string
  menu: string
  endpoint: string // contoh: /api/lokasi
  columns: Column[]
  searchable?: boolean
  deletable?: boolean
  rowKey?: string
  onRowClick?: (row: Row) => void
  actions?: ReactNode
}

export const fmt = {
  tgl: (k: string) => (r: Row) => tgl(r[k] as string | null),
  badge: (k: string) => (r: Row) => <Badge tone={String(r[k])}>{label(String(r[k] ?? '-'))}</Badge>,
  bool: (k: string, ya = 'Ya', tidak = 'Tidak') => (r: Row) => (r[k] ? ya : tidak),
}

/** Halaman daftar generik: cari + paginasi + hapus. Form tambah/ubah per modul menyusul. */
export default function ResourceList(p: Props) {
  const { can } = useAuth()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const key = p.rowKey ?? 'id'

  const list = useQuery({
    queryKey: ['resource', p.endpoint, page, q],
    queryFn: () => getList<Row>(p.endpoint, { page, q }),
    placeholderData: keepPreviousData,
  })
  const hapus = useMutation({
    mutationFn: (id: unknown) => send('delete', `${p.endpoint}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['resource', p.endpoint] }),
    onError: (e) => alert(errorMessage(e)),
  })

  return (
    <div className="space-y-4">
      <PageHeader title={p.title} subtitle={p.subtitle} actions={p.actions} />
      <Card>
        {p.searchable !== false && (
          <Input className="mb-3 !w-64" placeholder="Cari…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        )}
        {list.isLoading && <Spinner />}
        {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
        {list.data && list.data.data.length === 0 && <Empty />}
        {list.data && list.data.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  {p.columns.map((c) => <th key={c.key} className="px-3 py-2">{c.header}</th>)}
                  {p.deletable && can(p.menu, 'hapus') && <th />}
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((r) => (
                  <tr
                    key={String(r[key])}
                    className={`border-t ${p.onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}`}
                    onClick={() => p.onRowClick?.(r)}
                  >
                    {p.columns.map((c) => (
                      <td key={c.key} className="px-3 py-2">
                        {c.render ? c.render(r) : String(r[c.key] ?? '-')}
                      </td>
                    ))}
                    {p.deletable && can(p.menu, 'hapus') && (
                      <td className="px-3 py-2 text-right">
                        <button
                          className="text-xs text-red-600 hover:underline"
                          onClick={(e) => { e.stopPropagation(); if (confirm('Hapus data ini?')) hapus.mutate(r[key]) }}
                        >
                          Hapus
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={list.data?.meta} onPage={setPage} />
      </Card>
    </div>
  )
}

export { Button }
