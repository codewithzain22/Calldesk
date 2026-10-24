import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Today from './pages/Today'
import Leads from './pages/Leads'
import LeadForm from './pages/LeadForm'
import LeadDetail from './pages/LeadDetail'
import Projects from './pages/Projects'
import ProjectForm from './pages/ProjectForm'
import ProjectDetail from './pages/ProjectDetail'
import Payments from './pages/Payments'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Team from './pages/Team'
import TeamMember from './pages/TeamMember'
import MemberHome from './pages/MemberHome'
import { useAuth } from './auth/AuthContext'

export default function App() {
  const { status, profile } = useAuth()
  if (status === 'loading') return <div className="flex h-full items-center justify-center text-mute">Loading</div>
  if (status === 'signedOut' || !profile) return <Login />
  if (profile.role === 'member') return <MemberHome />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Today />} />
        <Route path="leads" element={<Leads />} />
        <Route path="leads/new" element={<LeadForm />} />
        <Route path="leads/:id" element={<LeadDetail />} />
        <Route path="leads/:id/edit" element={<LeadForm />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/new" element={<ProjectForm />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="projects/:id/edit" element={<ProjectForm />} />
        <Route path="payments" element={<Payments />} />
        <Route path="settings" element={<Settings />} />
        <Route path="team" element={<Team />} />
        <Route path="team/:id" element={<TeamMember />} />
        <Route path="*" element={<Today />} />
      </Route>
    </Routes>
  )
}
