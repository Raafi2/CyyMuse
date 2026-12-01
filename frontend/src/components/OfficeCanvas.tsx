import React, { useState, useEffect } from 'react'
import { Building2, Maximize2, Minimize2, History, Bot, Shield, Users, Sparkles, Monitor, Coffee } from 'lucide-react'
import { api } from '../api'
import type { Account, Task } from '../types'

interface OfficeCanvasProps {
  accounts: Account[]
  tasks: Task[]
  onSelectAccount: (account: Account) => void
  onOpenTask: (task: Task) => void
  onNewTask: () => void
}

type CameraView = 'depan' | 'belakang' | 'kiri' | 'kanan' | 'atas'

export const OfficeCanvas: React.FC<OfficeCanvasProps> = ({
  accounts,
  tasks,
  onSelectAccount,
}) => {
  const [camera, setCamera] = useState<CameraView>('kanan')
  const [expanded, setExpanded] = useState(false)
  const [logs, setLogs] = useState<any[]>([])

  useEffect(() => {
    api.getActivityLog(15).then(res => setLogs(res.data || [])).catch(() => {})
  }, [accounts.length, tasks.length])

  // Yang dibaca adalah semua Muse yang terhubung/online (tetap duduk di ruang kerja walau tidak ada tugas)
  const onlineResidents = accounts.filter(a => a.auth_status === 'terhubung')
  const activeTasks = tasks.filter(t => t.status === 'dikerjakan' || t.is_always)

  const isWorking = (accId: string) =>
    activeTasks.some(t => t.pelaksana?.some(p => p.id === accId))

  const getCameraTransform = (): string => {
    switch (camera) {
      case 'depan':
        return 'perspective(1100px) rotateX(48deg) rotateZ(0deg)'
      case 'belakang':
        return 'perspective(1100px) rotateX(48deg) rotateZ(180deg)'
      case 'kiri':
        return 'perspective(1100px) rotateX(52deg) rotateZ(-45deg)'
      case 'kanan':
        return 'perspective(1100px) rotateX(52deg) rotateZ(45deg)'
      case 'atas':
        return 'perspective(1100px) rotateX(12deg) rotateZ(0deg)'
    }
  }

  // Slot meja kerja di ruangan 3D
  const deskSlots = [
    { left: '16%', top: '24%' },
    { left: '46%', top: '24%' },
    { left: '76%', top: '24%' },
    { left: '16%', top: '52%' },
    { left: '46%', top: '52%' },
    { left: '76%', top: '52%' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
      }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Building2 size={20} color="#60a5fa" />
            <span>Rumah 3D CyyMuse — Live View</span>
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Penghuni online tetap duduk di meja kerja meski belum ada tugas • Rumah Lesehan untuk riwayat aktivitas.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="badge badge-green">
            <Users size={12} />
            <span>{onlineResidents.length} Penghuni Online</span>
          </span>
          <button
            className="btn btn-secondary"
            onClick={() => setExpanded(e => !e)}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{expanded ? 'Kecilkan' : 'Perluas'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: 3D Room + Rumah Lesehan Riwayat */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: expanded ? '1fr' : 'minmax(0, 1.7fr) minmax(300px, 1fr)',
        gap: '18px',
        alignItems: 'start',
      }}>
        {/* 3D Isometric House / Office */}
        <div className="card" style={{
          padding: '18px',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #121722 0%, #0b0f17 100%)',
          minHeight: expanded ? '560px' : '460px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          {/* Top badge */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 5 }}>
            <span className="badge badge-green" style={{ fontSize: '11px' }}>
              ● LIVE 3D • {onlineResidents.length} AKTIF
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Klik penghuni untuk cek detail / VM
            </span>
          </div>

          {/* 3D Isometric Stage */}
          <div style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '28px 12px',
          }}>
            <div style={{
              width: '100%',
              maxWidth: '580px',
              aspectRatio: '16 / 11',
              background: 'linear-gradient(135deg, #2a211b 0%, #1e1814 100%)',
              border: '3px solid #475569',
              borderRadius: '18px',
              boxShadow: '0 30px 60px rgba(0,0,0,0.65), inset 0 0 40px rgba(255,200,150,0.04)',
              position: 'relative',
              transform: getCameraTransform(),
              transformStyle: 'preserve-3d',
              transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
            }}>
              {/* Floor Grid Lines */}
              <div style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
                borderRadius: '14px',
              }} />

              {/* Zone Label: Area Meja Kerja */}
              <div style={{
                position: 'absolute',
                top: '8px',
                left: '14px',
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(59, 130, 246, 0.35)',
                color: '#93c5fd',
                fontSize: '10px',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: '6px',
              }}>
                MEJA KERJA MUSE
              </div>

              {/* Zone Label: Area Lesehan */}
              <div style={{
                position: 'absolute',
                bottom: '12px',
                right: '14px',
                width: '38%',
                height: '28%',
                background: 'rgba(120, 53, 15, 0.28)',
                border: '1px dashed rgba(251, 191, 36, 0.45)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: '4px',
              }}>
                <Coffee size={16} color="#fbbf24" />
                <span style={{ fontSize: '10px', fontWeight: 700, color: '#fcd34d' }}>RUMAH LESEHAN</span>
              </div>

              {/* Desks */}
              {deskSlots.map((slot, idx) => {
                const resident = onlineResidents[idx]
                const working = resident ? isWorking(resident.id) : false
                const isManager = resident?.role === 'manager'

                return (
                  <div
                    key={idx}
                    style={{
                      position: 'absolute',
                      left: slot.left,
                      top: slot.top,
                      transform: 'translate(-50%, -50%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: resident ? 'pointer' : 'default',
                    }}
                    onClick={() => resident && onSelectAccount(resident)}
                    title={resident ? `${resident.display_name} (${working ? 'Bekerja' : 'Duduk Santai'})` : 'Meja Kosong'}
                  >
                    {/* Desk surface + monitor */}
                    <div style={{
                      width: '68px',
                      height: '38px',
                      background: 'linear-gradient(180deg, #78350f 0%, #451a03 100%)',
                      border: '1px solid #92400e',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 6px 12px rgba(0,0,0,0.4)',
                      position: 'relative',
                    }}>
                      <Monitor size={16} color={resident ? (working ? '#34d399' : '#60a5fa') : '#64748b'} />
                    </div>

                    {/* Resident Character sitting at desk */}
                    {resident ? (
                      <div style={{
                        marginTop: '-10px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        transform: camera === 'atas' ? 'none' : 'rotateX(-30deg)',
                      }}>
                        <div style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          background: isManager
                            ? 'linear-gradient(135deg, #8b5cf6 0%, #3b82f6 100%)'
                            : working
                              ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                              : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                          border: '2px solid #fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '12px',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                        }}>
                          {resident.display_name.charAt(0).toUpperCase()}
                        </div>
                        <div style={{
                          marginTop: '3px',
                          background: 'rgba(15, 23, 42, 0.92)',
                          border: `1px solid ${working ? '#10b981' : '#3b82f6'}`,
                          color: '#f8fafc',
                          padding: '2px 7px',
                          borderRadius: '8px',
                          fontSize: '10px',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                        }}>
                          ● {resident.display_name} {isManager ? '★' : ''}
                          <div style={{ fontSize: '8px', fontWeight: 500, color: working ? '#34d399' : '#93c5fd', textAlign: 'center' }}>
                            {working ? 'Mengerjakan Tugas' : 'Duduk Santai'}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.2)', marginTop: '2px' }}>
                        Meja {idx + 1}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Camera Controls Bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '6px',
            zIndex: 5,
          }}>
            {(['depan', 'belakang', 'kiri', 'kanan', 'atas'] as CameraView[]).map(v => (
              <button
                key={v}
                onClick={() => setCamera(v)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: camera === v ? '1px solid var(--accent)' : '1px solid var(--border)',
                  background: camera === v ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.85)',
                  color: camera === v ? '#fff' : 'var(--text-secondary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Rumah Lesehan — Riwayat Aktivitas */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '520px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Coffee size={18} color="#fbbf24" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>Rumah Lesehan — Riwayat</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Catatan aktivitas nyata penghuni & sistem</div>
              </div>
            </div>
            <History size={16} color="var(--text-muted)" />
          </div>

          {/* Penghuni Online List */}
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              PENGHUNI ONLINE ({onlineResidents.length})
            </div>
            {onlineResidents.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '8px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                Belum ada akun Muse yang online. Tambahkan di tab Akun.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {onlineResidents.map(acc => (
                  <button
                    key={acc.id}
                    onClick={() => onSelectAccount(acc)}
                    className="btn btn-secondary"
                    style={{ fontSize: '11px', padding: '4px 10px' }}
                  >
                    <span style={{ color: '#10b981' }}>●</span>
                    <span>{acc.display_name}</span>
                    {acc.role === 'manager' && <Shield size={11} color="#c084fc" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Riwayat Aktivitas Nyata */}
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>
              RIWAYAT TERBARU
            </div>
            {logs.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>
                Belum ada riwayat aktivitas tercatat.
              </div>
            ) : (
              logs.map((log, i) => (
                <div
                  key={log.id || i}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontWeight: 600, color: '#93c5fd' }}>{log.action || 'aktivitas'}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                      {log.created_at ? new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    Oleh: <strong>{log.actor || 'system'}</strong>
                    {log.detail?.display_name ? ` • ${log.detail.display_name}` : ''}
                    {log.detail?.title ? ` • ${log.detail.title}` : ''}
                    {log.detail?.limit_used_pct !== undefined ? ` • Usage: ${log.detail.limit_used_pct}%` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
