import React, { useState, useRef } from 'react'
import {
  Plus,
  Shield,
  RefreshCw,
  PowerOff,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Gift,
  Download,
  Upload,
  Gauge,
  Sparkles,
} from 'lucide-react'
import { api } from '../api'
import type { Account } from '../types'

interface AccountPoolProps {
  accounts: Account[]
  onConnectAccount: (data: { session_token: string; label?: string; muse_joined_at?: string }) => Promise<void>
  onDisconnectAccount: (id: string) => Promise<void>
  onSetManager: (id: string) => Promise<void>
  onTestAccount: (id: string) => Promise<void>
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void
  onRefresh?: () => void
}

export const AccountPool: React.FC<AccountPoolProps> = ({
  accounts,
  onConnectAccount,
  onDisconnectAccount,
  onSetManager,
  onTestAccount,
  onToast,
  onRefresh,
}) => {
  const [showModal, setShowModal] = useState(false)
  const [sessionToken, setSessionToken] = useState('')
  const [label, setLabel] = useState('')
  const [joinedAt, setJoinedAt] = useState('')
  const [loading, setLoading] = useState(false)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [checkingQuotaId, setCheckingQuotaId] = useState<string | null>(null)
  const [checkingAllQuota, setCheckingAllQuota] = useState(false)

  // Redeem invitation code modal state
  const [redeemAccount, setRedeemAccount] = useState<Account | null>(null)
  const [redeemChars, setRedeemChars] = useState<string[]>(['', '', '', '', '', ''])
  const [redeeming, setRedeeming] = useState(false)

  // File import ref
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessionToken.trim()) return
    setLoading(true)
    try {
      await onConnectAccount({
        session_token: sessionToken.trim(),
        label: label.trim() || undefined,
        muse_joined_at: joinedAt ? new Date(joinedAt).toISOString() : undefined,
      })
      setSessionToken('')
      setLabel('')
      setJoinedAt('')
      setShowModal(false)
    } finally {
      setLoading(false)
    }
  }

  const handleTest = async (id: string) => {
    setTestingId(id)
    try {
      await onTestAccount(id)
    } finally {
      setTestingId(null)
    }
  }

  // Cek usage nyata dari muse.ai via Chrome CDP (logika MusangAPI)
  const handleCheckQuota = async (acc: Account) => {
    setCheckingQuotaId(acc.id)
    try {
      const res = await api.syncQuota(acc.id)
      onToast(res.message || `Usage ${acc.display_name}: ${res.data.limit_used_pct}%`, 'success')
      if (onRefresh) onRefresh()
    } catch (err: any) {
      onToast('Gagal cek usage dari muse.ai: ' + err.message, 'error')
      if (onRefresh) onRefresh()
    } finally {
      setCheckingQuotaId(null)
    }
  }

  const handleCheckAllQuota = async () => {
    setCheckingAllQuota(true)
    try {
      const res = await api.syncAllQuota()
      onToast(`Cek usage selesai: ${res.updated_count}/${res.total_checked} akun berhasil dibaca dari muse.ai`, res.updated_count > 0 ? 'success' : 'warn')
      if (onRefresh) onRefresh()
    } catch (err: any) {
      onToast('Gagal cek usage semua akun: ' + err.message, 'error')
    } finally {
      setCheckingAllQuota(false)
    }
  }

  const handleOpenRedeem = (acc: Account) => {
    setRedeemAccount(acc)
    setRedeemChars(['', '', '', '', '', ''])
  }

  const handleSubmitRedeem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!redeemAccount) return
    const code = redeemChars.join('').trim().toUpperCase()
    if (code.length !== 6) {
      onToast('Masukkan tepat 6 karakter kode undangan!', 'warn')
      return
    }
    setRedeeming(true)
    try {
      const res = await api.redeemCode(redeemAccount.id, code)
      onToast(res.message || 'Kode redeem berhasil diproses!', 'success')
      setRedeemAccount(null)
      if (onRefresh) onRefresh()
    } catch (err: any) {
      onToast('Gagal redeem: ' + err.message, 'error')
    } finally {
      setRedeeming(false)
    }
  }

  // Handle Export
  const handleExport = async () => {
    setExporting(true)
    try {
      const data = await api.exportData()
      const jsonStr = JSON.stringify(data, null, 2)
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cyymuse_backup_${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      onToast('Data berhasil diekspor (JSON)', 'success')
    } catch (err: any) {
      onToast('Gagal ekspor: ' + err.message, 'error')
    } finally {
      setExporting(false)
    }
  }

  // Handle Import
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    try {
      const res = await api.importDataFile(file)
      onToast(`Impor berhasil! Akun: ${res.imported?.accounts || 0}, Tugas: ${res.imported?.tasks || 0}`, 'success')
      if (onRefresh) onRefresh()
    } catch (err: any) {
      onToast('Gagal mengimpor file: ' + err.message, 'error')
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hidden File Input for Import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json,application/json"
        style={{ display: 'none' }}
      />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Pusat Akun & Undangan (Account Pool)</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Kelola akun Muse Anda, cek pemakaian kuota langsung dari muse.ai, serta ekspor/impor cadangan JSON.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Export Button */}
          <button
            className="btn btn-secondary"
            onClick={handleExport}
            disabled={exporting}
            title="Ekspor seluruh data akun, tugas, dan obrolan ke JSON"
          >
            <Download size={15} />
            <span>{exporting ? 'Mengekspor...' : 'Ekspor Data'}</span>
          </button>

          {/* Import Button */}
          <button
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            title="Impor akun atau cadangan dari file JSON (CyyMuse / MusangAPI)"
          >
            <Upload size={15} />
            <span>{importing ? 'Mengimpor...' : 'Impor Data'}</span>
          </button>

          {/* Real Quota Probe All */}
          <button
            className="btn btn-secondary"
            onClick={handleCheckAllQuota}
            disabled={checkingAllQuota || accounts.length === 0}
            title="Baca pemakaian kuota nyata langsung dari muse.ai untuk seluruh akun"
          >
            <Gauge size={15} className={checkingAllQuota ? 'spin' : ''} />
            <span>{checkingAllQuota ? 'Mengecek Usage...' : 'Cek Semua Usage'}</span>
          </button>

          {/* Connect Account Button */}
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} />
            <span>Sambungkan Akun Muse</span>
          </button>
        </div>
      </div>

      {/* Account Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>NAMA MUSE</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>PERAN</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>STATUS KONEKSI</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>LIMIT TERPAKAI</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>TOKEN TERSISA</th>
                <th style={{ padding: '14px 18px', fontWeight: 600 }}>KODE REDEEM</th>
                <th style={{ padding: '14px 18px', fontWeight: 600, textAlign: 'right' }}>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Belum ada akun tersambung. Klik "Sambungkan Akun Muse" atau "Impor Data" untuk mulai.
                  </td>
                </tr>
              ) : (
                accounts.map(acc => {
                  const hasQuota = acc.limit_used_pct !== null && acc.limit_used_pct !== undefined
                  const limitPct = acc.limit_used_pct ?? 0
                  const isManager = acc.role === 'manager'
                  const isTesting = testingId === acc.id
                  const isCheckingQuota = checkingQuotaId === acc.id

                  return (
                    <tr
                      key={acc.id}
                      style={{
                        borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      {/* Name */}
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            background: isManager ? 'linear-gradient(135deg, #8b5cf6 0%, #3b82f6 100%)' : 'var(--bg-tertiary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            color: '#fff',
                            fontSize: '14px',
                          }}>
                            {acc.display_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{acc.display_name}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              Plan: {acc.plan} • Key: ****{acc.token_fingerprint || 'none'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td style={{ padding: '14px 18px' }}>
                        {isManager ? (
                          <span className="badge badge-purple">
                            <Shield size={12} />
                            <span>Manager</span>
                          </span>
                        ) : (
                          <span className="badge badge-blue">Member</span>
                        )}
                      </td>

                      {/* Connection Status */}
                      <td style={{ padding: '14px 18px' }}>
                        {acc.auth_status === 'terhubung' ? (
                          <span className="badge badge-green">
                            <CheckCircle2 size={12} />
                            <span>{acc.health_status === 'sehat' ? 'Sehat' : 'Terhubung'}</span>
                          </span>
                        ) : (
                          <span className="badge badge-red">
                            <AlertTriangle size={12} />
                            <span>{acc.auth_status}</span>
                          </span>
                        )}
                      </td>

                      {/* Real Limit Bar + Cek Usage button */}
                      <td style={{ padding: '14px 18px', minWidth: '175px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px', fontSize: '11px' }}>
                          <span style={{ fontWeight: 600, color: hasQuota ? '#38bdf8' : 'var(--text-muted)' }}>
                            {hasQuota ? `${limitPct}% terpakai` : 'Belum dicek'}
                          </span>
                          <button
                            onClick={() => handleCheckQuota(acc)}
                            disabled={isCheckingQuota}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--accent)',
                              cursor: isCheckingQuota ? 'wait' : 'pointer',
                              fontSize: '11px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '3px',
                              padding: '0 4px',
                            }}
                            title="Baca kuota nyata dari panel Usage muse.ai"
                          >
                            <Gauge size={11} className={isCheckingQuota ? 'spin' : ''} />
                            <span>{isCheckingQuota ? 'Mengecek...' : 'Cek Usage'}</span>
                          </button>
                        </div>
                        <div style={{ width: '100%', height: '7px', background: 'var(--bg-secondary)', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{
                            width: `${hasQuota ? Math.min(limitPct, 100) : 0}%`,
                            height: '100%',
                            background: limitPct > 85 ? '#ef4444' : limitPct > 60 ? '#f59e0b' : '#3b82f6',
                            borderRadius: '4px',
                            transition: 'width 0.3s ease',
                          }} />
                        </div>
                        {hasQuota && (
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '3px' }}>
                            Sisa kuota: {100 - limitPct}%{acc.weekly_reset_label ? ` • Reset: ${acc.weekly_reset_label}` : ''}
                          </div>
                        )}
                      </td>

                      {/* Remaining / Bonus Tokens */}
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#fbbf24' }}>
                          <Gift size={14} />
                          <span>
                            {acc.extra_left
                              ? acc.extra_left
                              : acc.bonus_token_balance > 0
                                ? `${(acc.bonus_token_balance / 1000000).toFixed(0)}M`
                                : '0 (Belum ada bonus)'}
                          </span>
                        </div>
                      </td>

                      {/* Redeem Code */}
                      <td style={{ padding: '14px 18px' }}>
                        {acc.redeem_status === 'sudah' ? (
                          <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>✓ Sudah redeem</span>
                        ) : (
                          <button
                            className="btn btn-secondary"
                            onClick={() => handleOpenRedeem(acc)}
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            title="Masukkan kode undangan 6 karakter untuk bonus 1 Miliar token"
                          >
                            <Gift size={12} />
                            <span>Masukkan Kode</span>
                          </button>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                          {!isManager && acc.auth_status === 'terhubung' && (
                            <button
                              className="btn btn-secondary"
                              onClick={() => onSetManager(acc.id)}
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                              title="Tunjuk sebagai Manager Kantor"
                            >
                              Jadikan Manager
                            </button>
                          )}

                          <button
                            className="btn btn-secondary"
                            onClick={() => handleTest(acc.id)}
                            disabled={isTesting}
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            title="Tes koneksi browser & baca kuota nyata dari muse.ai"
                          >
                            <RefreshCw size={12} className={isTesting ? 'spin' : ''} />
                            <span>{isTesting ? 'Mengetes...' : 'Tes'}</span>
                          </button>

                          <button
                            className="btn btn-danger"
                            onClick={() => onDisconnectAccount(acc.id)}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title="Putuskan koneksi akun"
                          >
                            <PowerOff size={12} />
                          </button>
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

      {/* Modal Redeem Kode Undangan 6 Karakter */}
      {redeemAccount && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.78)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px',
        }}>
          <div className="card" style={{ width: '100%', maxWidth: '420px', background: 'var(--bg-card)', textAlign: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60a5fa' }}>
                <Gift size={26} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Redeem Kode Undangan</h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Masukkan kode undangan 6 karakter untuk akun <strong>{redeemAccount.display_name}</strong> (berlaku dalam 48 jam bergabung, bonus 1 Miliar Muse tokens).
              </p>
            </div>

            <form onSubmit={handleSubmitRedeem} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                {redeemChars.map((ch, idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={1}
                    value={ch}
                    onChange={e => {
                      const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                      const next = [...redeemChars]
                      next[idx] = val
                      setRedeemChars(next)
                      if (val && idx < 5) {
                        const nextInput = document.getElementById(`redeem-box-${idx + 1}`)
                        nextInput?.focus()
                      }
                    }}
                    onPaste={e => {
                      const pasted = e.clipboardData.getData('text').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                      if (pasted.length > 1) {
                        e.preventDefault()
                        const arr = pasted.split('').concat(['', '', '', '', '', '']).slice(0, 6)
                        setRedeemChars(arr)
                      }
                    }}
                    id={`redeem-box-${idx}`}
                    style={{
                      width: '46px',
                      height: '52px',
                      textAlign: 'center',
                      fontSize: '20px',
                      fontWeight: 700,
                      borderRadius: '10px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRedeemAccount(null)}
                  disabled={redeeming}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={redeeming || redeemChars.join('').length !== 6}
                  style={{ flex: 1 }}
                >
                  {redeeming ? 'Mengirim ke muse.ai...' : 'Confirm Redeem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Connect */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px',
        }}>
          <div className="card" style={{ width: '100%', maxWidth: '480px', background: 'var(--bg-card)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                <Sparkles size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Sambungkan Akun Muse Baru</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Tempelkan cookie dari browser atau import otomatis via ekstensi Chrome.
                </p>
              </div>
            </div>

            <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>
                  Token Sesi / Cookie muse.ai *
                </label>
                <textarea
                  required
                  rows={3}
                  value={sessionToken}
                  onChange={e => setSessionToken(e.target.value)}
                  placeholder="Tempelkan cookie header atau JSON dari browser..."
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    resize: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>
                  Label Akun (Opsional)
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={e => setLabel(e.target.value)}
                  placeholder="Misal: Cimnu, muse-riset"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>
                  Tanggal Akun Muse Dibuat (Opsional untuk jendela 48 jam)
                </label>
                <input
                  type="datetime-local"
                  value={joinedAt}
                  onChange={e => setJoinedAt(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                  disabled={loading}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading || !sessionToken.trim()}>
                  {loading ? 'Menghubungkan...' : 'Sambungkan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
