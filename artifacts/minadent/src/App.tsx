import React, { useEffect } from 'react'
import { Layout } from './components/Layout'
import { AuthProvider, useAuth } from './lib/auth'
import { initialSync } from './lib/sync'
import { runAutoBackupIfNeeded } from './lib/autoBackup'
import { DemoBanner } from './components/DemoBanner'

function SyncOnMount() {
  const { profile } = useAuth()
  useEffect(() => {
    if (!profile) return
    void initialSync().catch((error) => console.warn('[sync] initial refresh failed', error))
    void runAutoBackupIfNeeded()
  }, [profile])
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <SyncOnMount />
      <DemoBanner />
      <Layout />
    </AuthProvider>
  )
}
