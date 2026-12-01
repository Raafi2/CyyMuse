import React from 'react'
import { CheckSquare, MessageSquare, Repeat, Clock, CheckCircle2, XCircle, Ban } from 'lucide-react'
import type { Task } from '../types'

interface TaskBoardProps {
  tasks: Task[]
  onCancelTask: (id: string) => Promise<void>
  onOpenTaskThread: (task: Task) => void
  onGoToChat: () => void
}

export const TaskBoard: React.FC<TaskBoardProps> = ({
  tasks,
  onCancelTask,
  onOpenTaskThread,
  onGoToChat,
}) => {
  const getStatusBadge = (task: Task) => {
    if (task.is_always && task.status !== 'dibatalkan') {
      return <span className="badge badge-purple"><Repeat size={11} /> Always (Berjalan Terus)</span>
    }
    switch (task.status) {
      case 'dikerjakan':
        return <span className="badge badge-blue"><Clock size={11} /> Masih Dikerjakan</span>
      case 'selesai':
        return <span className="badge badge-green"><CheckCircle2 size={11} /> Selesai</span>
      case 'gagal':
        return <span className="badge badge-red"><XCircle size={11} /> Gagal</span>
      case 'dibatalkan':
        return <span className="badge badge-red"><Ban size={11} /> Dibatalkan</span>
      default:
        return <span className="badge badge-yellow">{task.status}</span>
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckSquare size={20} color="#60a5fa" />
            <span>Daftar Tugas Muse</span>
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Pantau siapa yang mengerjakan tugas beserta statusnya (Masih Dikerjakan / Always). Untuk menambah tugas baru, cukup perintahkan lewat Chat.
          </p>
        </div>

        <button className="btn btn-primary" onClick={onGoToChat}>
          <MessageSquare size={15} />
          <span>Tambah Tugas lewat Chat</span>
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>TUGAS</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>DIKERJAKAN OLEH (MUSE)</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>STATUS</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>WAKTU</th>
                <th style={{ padding: '14px 18px', fontWeight: 600, textAlign: 'right' }}>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Belum ada tugas. Buka tab <strong>Chat</strong> lalu centang <strong>"Jadikan Tugas"</strong> atau ketik <code>tugas: ...</code> / <code>always: ...</code> untuk menugaskan semua atau Muse tertentu.
                  </td>
                </tr>
              ) : (
                tasks.map(task => {
                  const workers = task.pelaksana || []
                  return (
                    <tr key={task.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '14px 18px', maxWidth: '380px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{task.title}</div>
                        {task.brief && task.brief !== task.title && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {task.brief}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        {workers.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {workers.map(w => (
                              <span key={w.id} className="badge badge-blue" style={{ fontSize: '11px' }}>
                                {w.display_name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Semua Muse</span>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        {getStatusBadge(task)}
                      </td>

                      <td style={{ padding: '14px 18px', fontSize: '12px', color: 'var(--text-muted)' }}>
                        {new Date(task.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>

                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          {task.room_id && (
                            <button
                              className="btn btn-secondary"
                              onClick={() => onOpenTaskThread(task)}
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              Lihat Chat
                            </button>
                          )}
                          {(task.status === 'dikerjakan' || task.is_always) && (
                            <button
                              className="btn btn-danger"
                              onClick={() => onCancelTask(task.id)}
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              Hentikan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
