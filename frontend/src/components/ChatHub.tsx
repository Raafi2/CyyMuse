import React, { useState, useEffect, useRef } from 'react'
import { MessageSquare, Send, Users, Lock, Bot, User, CheckSquare, Repeat } from 'lucide-react'
import { api } from '../api'
import type { Room, Message, Account } from '../types'

interface ChatHubProps {
  rooms: Room[]
  accounts: Account[]
  activeRoomId?: string | null
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void
  onRefreshRooms?: () => void
}

export const ChatHub: React.FC<ChatHubProps> = ({
  rooms,
  accounts,
  activeRoomId,
  onToast,
  onRefreshRooms,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState('')
  const [recipient, setRecipient] = useState('Semua')
  const [isTaskMode, setIsTaskMode] = useState(false)
  const [isAlwaysMode, setIsAlwaysMode] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const connectedAccounts = accounts.filter(a => a.auth_status === 'terhubung')
  const allRecipientOptions = Array.from(new Set(['Semua', ...connectedAccounts.map(a => a.display_name)]))

  const mainRoom = rooms.find(r => r.kind === 'utama') || rooms[0] || null
  const privateRooms = rooms.filter(r => r.kind === 'privat')

  useEffect(() => {
    if (activeRoomId) {
      const found = rooms.find(r => r.id === activeRoomId)
      if (found) setSelectedRoom(found)
    } else if (!selectedRoom && mainRoom) {
      setSelectedRoom(mainRoom)
    }
  }, [rooms, activeRoomId])

  const fetchMessages = async (roomId: string) => {
    try {
      const res = await api.getMessages(roomId)
      setMessages(res.data)
    } catch {
      // silent
    }
  }

  useEffect(() => {
    if (selectedRoom) {
      fetchMessages(selectedRoom.id)
      const timer = setInterval(() => fetchMessages(selectedRoom.id), 4000)
      return () => clearInterval(timer)
    }
  }, [selectedRoom])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleOpenPrivateChat = async (acc: Account) => {
    try {
      const res = await api.getOrCreatePrivateRoom(acc.id)
      setSelectedRoom(res.data)
      setRecipient(acc.display_name)
      if (onRefreshRooms) onRefreshRooms()
    } catch (err: any) {
      onToast('Gagal membuka chat privat: ' + err.message, 'error')
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || !selectedRoom) return
    const text = inputText.trim()
    const target = selectedRoom.kind === 'privat'
      ? (selectedRoom.title.replace(/^Privat:\s*/i, '') || recipient)
      : recipient

    setInputText('')
    setSending(true)

    try {
      const res = await api.sendMessage(
        selectedRoom.id,
        text,
        'owner',
        'Owner',
        target,
        {
          is_task: isTaskMode || isAlwaysMode,
          is_always: isAlwaysMode,
        }
      )

      setMessages(prev => {
        const next = [...prev, res.data]
        if (res.replies && res.replies.length > 0) {
          next.push(...res.replies)
        } else if (res.reply) {
          next.push(res.reply)
        }
        return next
      })

      if (res.task) {
        onToast(`Tugas "${res.task.title}" dicatat ke Daftar Tugas!`, 'success')
      }
      if (res.error) {
        onToast('Peringatan: ' + res.error, 'warn')
      }
      if (onRefreshRooms) onRefreshRooms()
    } catch (err: any) {
      onToast('Gagal mengirim pesan: ' + err.message, 'error')
    } finally {
      setSending(false)
    }
  }

  const getBadgeStyle = (name: string) => {
    const n = (name || '').toLowerCase()
    if (n.includes('owner') || n.includes('anda')) {
      return { bg: '#1e40af', text: '#dbeafe', border: '#3b82f6' }
    }
    if (n.includes('sistem')) {
      return { bg: '#7f1d1d', text: '#fee2e2', border: '#ef4444' }
    }
    return { bg: '#4c1d95', text: '#ede9fe', border: '#8b5cf6' }
  }

  const formatTimestamp = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' WIB'
    } catch {
      return dateStr
    }
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '270px 1fr',
      gap: '16px',
      height: 'calc(100vh - 120px)',
      background: 'var(--bg-secondary)',
      border: '1px solid var(--border)',
      borderRadius: '14px',
      overflow: 'hidden',
    }}>
      {/* Sidebar: Ruang Utama & Chat Privat */}
      <div style={{
        background: 'var(--bg-card)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}>
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 700, fontSize: '15px' }}>Obrolan CyyMuse</div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Ruang Utama & Chat Privat per Muse</div>
        </div>

        {/* Ruang Utama */}
        <div style={{ padding: '10px 10px 4px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 8px' }}>
            RUANG UTAMA (DISKUSI SEMUA MUSE)
          </div>
          {mainRoom && (
            <button
              onClick={() => {
                setSelectedRoom(mainRoom)
                setRecipient('Semua')
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '8px',
                border: 'none',
                background: selectedRoom?.id === mainRoom.id ? 'var(--bg-tertiary)' : 'transparent',
                color: selectedRoom?.id === mainRoom.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                cursor: 'pointer',
                textAlign: 'left',
                fontSize: '13px',
                fontWeight: selectedRoom?.id === mainRoom.id ? 600 : 500,
              }}
            >
              <Users size={16} color="#3b82f6" />
              <span>{mainRoom.title}</span>
            </button>
          )}
        </div>

        {/* Chat Privat: Pilih Muse */}
        <div style={{ padding: '10px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 8px' }}>
            CHAT PRIVAT (PILIH MUSE)
          </div>
          {connectedAccounts.length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '8px 12px' }}>
              Belum ada Muse terhubung.
            </div>
          ) : (
            connectedAccounts.map(acc => {
              const pRoom = privateRooms.find(r => r.title === `Privat: ${acc.display_name}`)
              const isSelected = pRoom && selectedRoom?.id === pRoom.id
              return (
                <button
                  key={acc.id}
                  onClick={() => handleOpenPrivateChat(acc)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: isSelected ? 'var(--bg-tertiary)' : 'transparent',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: isSelected ? 600 : 500,
                    marginBottom: '2px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Lock size={14} color="#a855f7" />
                    <span>{acc.display_name}</span>
                  </div>
                  <span style={{ fontSize: '10px', color: '#10b981' }}>●</span>
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* Main Chat Panel */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-card)' }}>
        {/* Chat Header */}
        <div style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{selectedRoom ? selectedRoom.title : 'Pilih Ruangan'}</span>
              {selectedRoom?.kind === 'privat' ? (
                <span className="badge badge-purple" style={{ fontSize: '11px' }}>Chat Privat 1-on-1</span>
              ) : (
                <span className="badge badge-blue" style={{ fontSize: '11px' }}>Diskusi Ruang Utama</span>
              )}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Terhubung langsung ke muse.ai. Aktifkan mode "Tugaskan" atau "Always" untuk langsung mencatat perintah ke Daftar Tugas.
            </div>
          </div>
        </div>

        {/* Messages List */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}>
          {messages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)' }}>
              <MessageSquare size={36} style={{ opacity: 0.3, marginBottom: '8px' }} />
              <div>Belum ada pesan di ruangan ini.</div>
              <div style={{ fontSize: '12px' }}>Mulai obrolan nyata atau beri perintah tugas ke Muse di bawah.</div>
            </div>
          ) : (
            messages.map(msg => {
              const isOwner = msg.sender_kind === 'owner'
              const sender = msg.sender_name || (isOwner ? 'Owner' : 'Muse')
              const recipientName = msg.recipient_name || 'Semua'
              const senderStyle = getBadgeStyle(sender)

              return (
                <div
                  key={msg.id}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: `1px solid ${senderStyle.border}44`,
                    borderLeft: `4px solid ${senderStyle.border}`,
                    borderRadius: '12px',
                    padding: '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: senderStyle.bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: senderStyle.text,
                      }}>
                        {isOwner ? <User size={15} /> : <Bot size={15} />}
                      </div>

                      <span style={{
                        background: senderStyle.bg,
                        color: senderStyle.text,
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '12px',
                      }}>
                        {sender}
                      </span>

                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>→</span>

                      <span style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        color: 'var(--text-secondary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '12px',
                      }}>
                        {recipientName}
                      </span>
                    </div>

                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {formatTimestamp(msg.created_at)}
                    </div>
                  </div>

                  <div style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-primary)', paddingLeft: '36px', whiteSpace: 'pre-wrap' }}>
                    {msg.body}
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input Form + Task Mode toggles */}
        <form
          onSubmit={handleSend}
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            background: 'var(--bg-secondary)',
          }}
        >
          {/* Task instruction toggles */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isTaskMode}
                onChange={e => setIsTaskMode(e.target.checked)}
              />
              <CheckSquare size={13} color="#60a5fa" />
              <span>Jadikan Tugas</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isAlwaysMode}
                onChange={e => {
                  setIsAlwaysMode(e.target.checked)
                  if (e.target.checked) setIsTaskMode(true)
                }}
              />
              <Repeat size={13} color="#c084fc" />
              <span>Status Always (Berjalan Terus)</span>
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {selectedRoom?.kind !== 'privat' && (
              <select
                value={recipient}
                onChange={e => setRecipient(e.target.value)}
                disabled={sending}
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  minWidth: '130px',
                }}
              >
                {allRecipientOptions.map(opt => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              placeholder={isTaskMode ? 'Tulis instruksi tugas untuk dikerjakan Muse...' : 'Tulis pesan...'}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              disabled={sending}
              style={{
                flex: 1,
                padding: '10px 16px',
                borderRadius: '8px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                outline: 'none',
              }}
            />

            <button
              type="submit"
              className="btn btn-primary"
              disabled={sending || !inputText.trim()}
              style={{ minWidth: '110px' }}
            >
              <Send size={15} />
              <span>{sending ? 'Membalas...' : 'Kirim'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
