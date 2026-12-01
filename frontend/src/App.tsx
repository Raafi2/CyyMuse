import { useState, useEffect } from 'react'
import { Navbar } from './components/Navbar'
import { OfficeCanvas } from './components/OfficeCanvas'
import { TaskBoard } from './components/TaskBoard'
import { AccountPool } from './components/AccountPool'
import { ChatHub } from './components/ChatHub'
import { BrowserVM } from './components/BrowserVM'
import { api } from './api'
import type { Account, Task, Room } from './types'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

interface Toast {
  id: string
  message: string
  type: 'info' | 'success' | 'warn' | 'error'
}

export function App() {
  const [activeTab, setActiveTab] = useState<string>('office')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null)
  const [browserAccountId, setBrowserAccountId] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = (message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9)
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 4500)
  }

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }

  const loadData = async () => {
    try {
      const [accRes, taskRes, roomRes] = await Promise.all([
        api.getAccounts(),
        api.getTasks(),
        api.getRooms(),
      ])
      setAccounts(accRes.data)
      setTasks(taskRes.data)
      setRooms(roomRes.data)
    } catch (err: any) {
      console.error('Error fetching data:', err)
    }
  }

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 8000)
    return () => clearInterval(interval)
  }, [])

  const handleCancelTask = async (id: string) => {
    try {
      await api.cancelTask(id)
      setTasks(prev => prev.map(t => (t.id === id ? { ...t, status: 'dibatalkan' } : t)))
      addToast('Tugas berhasil dihentikan', 'warn')
    } catch (err: any) {
      addToast(err.message, 'error')
    }
  }

  // Account Actions
  const handleConnectAccount = async (data: { session_token: string; label?: string; muse_joined_at?: string }) => {
    try {
      const res = await api.connectAccount(data)
      setAccounts(prev => [...prev, res.data])
      addToast(`Akun "${res.data.display_name}" berhasil tersambung!`, 'success')
      loadData()
    } catch (err: any) {
      addToast(err.message, 'error')
    }
  }

  const handleDisconnectAccount = async (id: string) => {
    try {
      await api.disconnectAccount(id)
      setAccounts(prev => prev.filter(a => a.id !== id))
      addToast('Akun berhasil diputuskan dan dihapus dari pool', 'warn')
    } catch (err: any) {
      addToast(err.message, 'error')
    }
  }

  const handleSetManager = async (id: string) => {
    try {
      const res = await api.setManager(id)
      setAccounts(prev => prev.map(a => ({ ...a, role: a.id === id ? 'manager' : 'member' })))
      addToast(`${res.data.display_name} sekarang adalah Manager Kantor!`, 'success')
    } catch (err: any) {
      addToast(err.message, 'error')
    }
  }

  const handleTestAccount = async (id: string) => {
    try {
      const res = await api.testAccount(id)
      addToast(`Tes Sesi: ${res.status.toUpperCase()}`, res.status === 'sehat' ? 'success' : 'warn')
      loadData()
    } catch (err: any) {
      addToast('Tes Gagal: ' + err.message, 'error')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Floating Toast Stack */}
      <div style={{
        position: 'fixed',
        top: '76px',
        right: '24px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        pointerEvents: 'none',
      }}>
        {toasts.map(toast => {
          const bg =
            toast.type === 'success' ? '#064e3b' :
            toast.type === 'error' ? '#7f1d1d' :
            toast.type === 'warn' ? '#78350f' : '#1e293b'
          const border =
            toast.type === 'success' ? '#10b981' :
            toast.type === 'error' ? '#ef4444' :
            toast.type === 'warn' ? '#f59e0b' : '#3b82f6'

          return (
            <div
              key={toast.id}
              style={{
                pointerEvents: 'auto',
                background: bg,
                border: `1px solid ${border}`,
                color: '#fff',
                padding: '12px 18px',
                borderRadius: '10px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                minWidth: '280px',
                maxWidth: '400px',
                fontSize: '13px',
                fontWeight: 500,
              }}
            >
              {toast.type === 'success' && <CheckCircle2 size={16} color="#34d399" />}
              {toast.type === 'error' && <AlertCircle size={16} color="#f87171" />}
              {toast.type === 'warn' && <AlertCircle size={16} color="#fbbf24" />}
              {toast.type === 'info' && <Info size={16} color="#60a5fa" />}
              <span style={{ flex: 1 }}>{toast.message}</span>
              <button
                onClick={() => removeToast(toast.id)}
                style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: 0 }}
              >
                <X size={14} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onToast={addToast}
      />

      {/* Main Content */}
      <main style={{ flex: 1, maxWidth: '1440px', width: '100%', margin: '0 auto', padding: '24px' }}>
        {activeTab === 'office' && (
          <OfficeCanvas
            accounts={accounts}
            tasks={tasks}
            onSelectAccount={(acc) => {
              setBrowserAccountId(acc.id)
              setActiveTab('browser')
            }}
            onOpenTask={(task) => {
              if (task.room_id) {
                setActiveRoomId(task.room_id)
                setActiveTab('chat')
              }
            }}
            onNewTask={() => setActiveTab('chat')}
          />
        )}

        {activeTab === 'chat' && (
          <ChatHub
            rooms={rooms}
            accounts={accounts}
            activeRoomId={activeRoomId}
            onToast={addToast}
            onRefreshRooms={loadData}
          />
        )}

        {activeTab === 'browser' && (
          <BrowserVM
            accounts={accounts}
            initialAccountId={browserAccountId}
            onToast={addToast}
            onRefreshAccounts={loadData}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountPool
            accounts={accounts}
            onConnectAccount={handleConnectAccount}
            onDisconnectAccount={handleDisconnectAccount}
            onSetManager={handleSetManager}
            onTestAccount={handleTestAccount}
            onToast={addToast}
            onRefresh={loadData}
          />
        )}

        {activeTab === 'tasks' && (
          <TaskBoard
            tasks={tasks}
            onCancelTask={handleCancelTask}
            onOpenTaskThread={(task) => {
              if (task.room_id) {
                setActiveRoomId(task.room_id)
                setActiveTab('chat')
              }
            }}
            onGoToChat={() => setActiveTab('chat')}
          />
        )}
      </main>
    </div>
  )
}

export default App
