import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from '@/auth/AuthContext'
import { RequireAuth, RequireMenu } from '@/auth/guards'
import Layout from '@/components/Layout'
import { MENU_PATH } from '@/components/menu'
import Login from '@/pages/Login'
import { ForgotPassword, ResetPassword } from '@/pages/PasswordReset'
import Dashboard from '@/pages/Dashboard'
import TugasSaya, { TugasSelesai } from '@/pages/Tugas'
import TugasSelesaiDetail from '@/pages/TugasSelesaiDetail'
import Notifikasi from '@/pages/Notifikasi'
import Penjadwalan from '@/pages/Penjadwalan'
import PenjadwalanForm from '@/pages/PenjadwalanForm'
import Tim from '@/pages/Tim'
import ProjectDetail from '@/pages/ProjectDetail'
import ProjectList from '@/pages/ProjectList'
import ProjectForm from '@/pages/ProjectForm'
import WfhForm from '@/pages/WfhForm'
import MomForm from '@/pages/MomForm'
import MomDetail from '@/pages/MomDetail'
import MomList from '@/pages/MomList'
import Profil from '@/pages/Profil'
import WfhList from '@/pages/WfhList'
import WfhDetail from '@/pages/WfhDetail'
import { JenisEvent, Karyawan, Lokasi, Proyek, Role } from '@/pages/Master'

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

function Home() {
  const { me } = useAuth()
  const first = me?.akses.find((a) => a.lihat && MENU_PATH[a.kode_menu])
  return first ? <Navigate to={MENU_PATH[first.kode_menu]!} replace /> : <div className="p-8">Akun Anda belum memiliki akses menu.</div>
}

const guarded = (menu: string, el: React.ReactNode) => <Route element={<RequireMenu menu={menu} />}>{el}</Route>

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/lupa-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                {guarded('analitik_admin', <Route path="/dashboard" element={<Dashboard />} />)}
                {guarded('tugas_saya', <Route path="/tugas" element={<TugasSaya />} />)}
                {guarded('tugas_selesai', <>
                  <Route path="/tugas-selesai" element={<TugasSelesai />} />
                  <Route path="/tugas-selesai/:id" element={<TugasSelesaiDetail />} />
                </>)}
                {guarded('penjadwalan', <>
                  <Route path="/penjadwalan" element={<Penjadwalan />} />
                  <Route path="/penjadwalan/baru" element={<PenjadwalanForm />} />
                  <Route path="/penjadwalan/:id/ubah" element={<PenjadwalanForm />} />
                </>)}
                {guarded('manajemen_tim', <Route path="/tim" element={<Tim />} />)}
                {guarded('manajemen_project', <>
                  <Route path="/project" element={<ProjectList />} />
                  <Route path="/project/baru" element={<ProjectForm />} />
                  <Route path="/project/:id" element={<ProjectDetail />} />
                  <Route path="/project/:id/ubah" element={<ProjectForm />} />
                </>)}
                {guarded('mom', <>
                  <Route path="/mom" element={<MomList />} />
                  <Route path="/mom/baru" element={<MomForm />} />
                  <Route path="/mom/:id" element={<MomDetail />} />
                  <Route path="/mom/:id/ubah" element={<MomForm />} />
                </>)}
                {guarded('wfh', <>
                  <Route path="/wfh" element={<WfhList />} />
                  <Route path="/wfh/baru" element={<WfhForm />} />
                  <Route path="/wfh/:id" element={<WfhDetail />} />
                  <Route path="/wfh/:id/edit" element={<WfhForm />} />
                </>)}
                {guarded('data_karyawan', <Route path="/karyawan" element={<Karyawan />} />)}
                {guarded('proyek', <Route path="/proyek" element={<Proyek />} />)}
                {guarded('lokasi', <Route path="/lokasi" element={<Lokasi />} />)}
                {guarded('jenis_event', <Route path="/jenis-event" element={<JenisEvent />} />)}
                {guarded('manajemen_role', <Route path="/role" element={<Role />} />)}
                <Route path="/profil" element={<Profil />} />
                <Route path="/notifikasi" element={<Notifikasi />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}