import { useQuery } from '@tanstack/react-query'
import { errorMessage, get } from '@/lib/api'
import { ErrorBox, Modal, Spinner } from '@/components/ui'
import TugasFormModal from '@/components/TugasFormModal'
import type { TugasDetail } from '@/lib/tugas'

/** Ubah isi tugas (judul, prioritas, deadline, penerima, status). Hak ubah tetap dicek backend: pemberi tugas atau admin. */
export default function TaskEditModal({ taskId, onClose }: { taskId: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['tugas-detail', taskId], queryFn: () => get<TugasDetail>(`/api/tugas/${taskId}`) })
  if (q.data) return <TugasFormModal tugas={q.data} onClose={onClose} />
  return (
    <Modal title="Ubah Tugas" onClose={onClose}>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
    </Modal>
  )
}