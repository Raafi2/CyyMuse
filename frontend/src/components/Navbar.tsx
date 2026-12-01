import React, { useState, useEffect } from 'react'
import { Bell, CheckCheck, RefreshCw, CheckSquare, Users, MessageSquare, Building2, MonitorPlay } from 'lucide-react'
import { api } from '../api'
import type { NotificationItem } from '../types'

interface NavbarProps {
  activeTab: string
  setActiveTab: (tab: string) => void
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, onToast }) => {
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [showNotifications, setShowNotifications] = useState<boolean>(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loadingNotifs, setLoadingNotifs] = useState<boolean>(false)

  // Fetch unread count periodically
  const fetchUnread = async () => {
    try {
      const res = await api.getUnreadCount()
      setUnreadCount(res.unread_count)
    } catch {
      // offline or silent
    }
  }

  const loadNotificationsList = async () => {
    setLoadingNotifs(true)
    try {
      const res = await api.getNotifications()
      setNotifications(res.data)
      setUnreadCount(res.unread_count)
    } catch (err: any) {
      onToast('Gagal memuat notifikasi: ' + err.message, 'error')
    } finally {
      setLoadingNotifs(false)
    }
  }

  const toggleNotifications = () => {
    const next = !showNotifications
    setShowNotifications(next)
    if (next) {
      loadNotificationsList()
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead()
      setUnreadCount(0)
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      onToast('Semua notifikasi ditandai telah dibaca', 'success')
    } catch (err: any) {
      onToast(err.message, 'error')
    }
  }

  useEffect(() => {
    fetchUnread()
    const timer = setInterval(fetchUnread, 10000)
    return () => clearInterval(timer)
  }, [])

  const navItems = [
    { id: 'office', label: 'Rumah 3D', icon: Building2 },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'browser', label: 'Browser & VM', icon: MonitorPlay },
    { id: 'accounts', label: 'Akun', icon: Users },
    { id: 'tasks', label: 'Tugas', icon: CheckSquare },
  ]

  return (
    <header style={{
      background: 'var(--bg-secondary)',
      borderBottom: '1px solid var(--border)',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      padding: '0 24px',
      height: '64px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}>
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{
          width: '36px',
          height: '36px',
          borderRadius: '10px',
          background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          color: '#fff',
          fontSize: '18px',
          boxShadow: '0 4px 12px rgba(99, 102, 241, 0.35)',
        }}>
          C
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: '17px', letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>CyyMuse</span>
            <span className="badge badge-purple" style={{ fontSize: '10px', padding: '2px 6px' }}>v2.1</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Virtual Muse Headquarters</div>
        </div>
      </div>

      {/* Nav Tabs */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        {navItems.map(item => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontWeight: isActive ? 600 : 500,
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon size={16} color={isActive ? '#3b82f6' : 'currentColor'} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Right Tools: Notification Bell (Shopee Style) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', position: 'relative' }}>
        {/* Shopee-style Notification Bell Button */}
        <button
          onClick={toggleNotifications}
          style={{
            position: 'relative',
            background: showNotifications ? 'var(--bg-tertiary)' : 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--text-primary)',
            transition: 'all 0.15s ease',
          }}
          title="Notifikasi Masuk"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: '#ef4444',
                color: '#fff',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 700,
                minWidth: '18px',
                height: '18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 4px',
                boxShadow: '0 2px 6px rgba(239, 68, 68, 0.5)',
                animation: 'pulseGlow 2s infinite',
              }}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {/* Shopee-style Notification Dropdown Popover */}
        {showNotifications && (
          <div
            style={{
              position: 'absolute',
              top: '52px',
              right: '0',
              width: '380px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.6)',
              zIndex: 100,
              overflow: 'hidden',
              animation: 'slideDown 0.15s ease',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--bg-secondary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bell size={16} color="#3b82f6" />
                <span style={{ fontWeight: 700, fontSize: '14px' }}>Notifikasi Masuk</span>
                {unreadCount > 0 && (
                  <span className="badge badge-red" style={{ fontSize: '10px' }}>
                    {unreadCount} baru
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#3b82f6',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <CheckCheck size={14} />
                  <span>Baca Semua</span>
                </button>
              )}
            </div>

            {/* List */}
            <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {loadingNotifs ? (
                <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <RefreshCw size={20} className="spin" style={{ marginBottom: '8px' }} />
                  <div>Memuat notifikasi...</div>
                </div>
              ) : notifications.length === 0 ? (
                <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <Bell size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
                  <div style={{ fontSize: '14px', fontWeight: 500 }}>Belum ada notifikasi</div>
                  <div style={{ fontSize: '12px' }}>Pemberitahuan tugas dan akun akan muncul di sini.</div>
                </div>
              ) : (
                notifications.map(item => (
                  <div
                    key={item.id}
                    style={{
                      padding: '12px 18px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                      background: item.read ? 'transparent' : 'rgba(59, 130, 246, 0.05)',
                      transition: 'background 0.15s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 600, fontSize: '13px', color: item.read ? 'var(--text-primary)' : '#60a5fa' }}>
                        {item.title}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      {item.body}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '10px',
                textAlign: 'center',
                borderTop: '1px solid var(--border)',
                background: 'var(--bg-secondary)',
                fontSize: '11px',
                color: 'var(--text-muted)',
              }}
            >
              Sistem Notifikasi Real-time CyyMuse
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
