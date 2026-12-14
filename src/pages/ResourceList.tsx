import { useState } from 'react'
import type { ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import FormModal from '@/components/FormModal'
import type { FieldDef } from '@/components/FormModal'
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Pagination, Spinner } from '@/components/ui'
import { label, tgl } from '@/lib/format'

export type Row = Record<string, unknown>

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
  /** Jika diisi, muncul tombol Tambah dan Ubah. */
  form?: { fields: FieldDef[]; createLabel: string; entity: string }
  /** Tombol tambahan di tiap baris. */
  rowActions?: (row: Row) => ReactNode
}

export const fmt = {
  tgl: (k: string) => (r: Row) => tgl(r[k] as string | null),
  badge: (k: string) => (r: Row) => <Badge tone={String(r[k])}>{label(String(r[k] ?? '-'))}</Badge>,
  bool: (k: string, ya = 'Ya', tidak = 'Tidak') => (r: Row) => (r[k] ? ya : tidak),
}

/** Daftar generik: cari, paginasi, tambah, ubah, hapus. */
export default function ResourceList(p: Props) {
  const { can } = useAuth()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const key = p.rowKey ?? 'id'
  const canEdit = !!p.form && can(p.menu, 'ubah')
  const canDelete = !!p.deletable && can(p.menu, 'hapus')

  const list = useQuery({
    queryKey: ['resource', p.endpoint, page, q],
    queryFn: () => getList<Row>(p.endpoint, { page, q }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['resource', p.endpoint] })
    qc.invalidateQueries({ queryKey: ['options'] })
  }
  const hapus = useMutation({
    mutationFn: (id: unknown) => send('delete', `${p.endpoint}/${id}`),
    onSuccess: refresh,
    onError: (e) => alert(errorMessage(e)),
  })

  const simpan = async (payload: Row) => {
    if (editing === 'new') await send('post', p.endpoint, payload)
    else if (editing) await send('put', `${p.endpoint}/${editing[key]}`, payload)
    refresh()
    setEditing(null)
  }

  const header = (
    <>
      {p.actions}
      {p.form && can(p.menu, 'buat') && (
        <Button variant="ghost" className="!text-brand" onClick={() => setEditing('new')}>
          + {p.form.createLabel}
        </Button>
      )}
    </>
  )

  return (
    <div className="space-y-4">
      <PageHeader title={p.title} subtitle={p.subtitle} actions={header} />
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
                  <th />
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
                    <td className="space-x-3 whitespace-nowrap px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      {p.rowActions?.(r)}
                      {canEdit && (
                        <button className="text-xs text-brand hover:underline" onClick={() => setEditing(r)}>Ubah</button>
                      )}
                      {canDelete && (
                        <button className="text-xs text-red-600 hover:underline" onClick={() => confirm('Hapus data ini?') && hapus.mutate(r[key])}>Hapus</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={list.data?.meta} onPage={setPage} />
      </Card>
      {editing && p.form && (
        <FormModal
          title={editing === 'new' ? p.form.createLabel : `Ubah ${p.form.entity}`}
          fields={p.form.fields}
          initial={editing === 'new' ? null : editing}
          onSubmit={simpan}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}