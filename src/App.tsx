import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/auth/RequireAuth'
import { AgentLockProvider } from '@/context/AgentLockContext'
import { AppLayout } from '@/layout/AppLayout'
import { HomePage } from '@/pages/HomePage'
import { ProfilePage } from '@/pages/ProfilePage'
import { SitesPage } from '@/pages/SitesPage'
import { ApplyPage } from '@/pages/ApplyPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { LoginPage } from '@/pages/LoginPage'
import { DesktopAgentPage } from '@/pages/DesktopAgentPage'
import { AdminPage } from '@/pages/AdminPage'

import './App.css'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/:accessKey" element={<AdminPage />} />
        <Route element={<RequireAuth />}>
          <Route
            element={
              <AgentLockProvider>
                <AppLayout />
              </AgentLockProvider>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="sites" element={<SitesPage />} />
            <Route path="apply" element={<ApplyPage />} />
            <Route path="agent" element={<DesktopAgentPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}
