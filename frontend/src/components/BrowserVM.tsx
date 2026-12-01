import React, { useState, useEffect, useRef } from 'react'
import {
  Globe,
  Power,
  PowerOff,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  MonitorPlay,
  Send,
  ArrowDown,
  ArrowUp,
  Cpu,
} from 'lucide-react'
import { api } from '../api'
import type { Account } from '../types'

interface BrowserVMProps {
  accounts: Account[]
  initialAccountId?: string | null
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void
  onRefreshAccounts?: () => void
}

export const BrowserVM: React.FC<BrowserVMProps> = ({
  accounts,
  initialAccountId,
  onToast,
  onRefreshAccounts,
}) => {
  const connectedAccounts = accounts.filter(a => a.auth_status === 'terhubung')
  const [selectedId, setSelectedId] = useState<string>('')
  const [urlInput, setUrlInput] = useState<string>('https://muse.ai/')
  const [currentUrl, setCurrentUrl] = useState<string>('')
  const [pageTitle, setPageTitle] = useState<string>('')
  const [vmState, setVmState] = useState<string>('UNKNOWN')
  const [browserOpen, setBrowserOpen] = useState<boolean>(false)
  const [screenshot, setScreenshot] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(false)
  const [typeText, setTypeText] = useState<string>('')
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (initialAccountId && connectedAccounts.some(a => a.id === initialAccountId)) {
      setSelectedId(initialAccountId)
    } else if (!selectedId && connectedAccounts.length > 0) {
      setSelectedId(connectedAccounts[0].id)
    }
  }, [initialAccountId, connectedAccounts.length])

  const selectedAcc = connectedAccounts.find(a => a.id === selectedId) || null

  const checkStatus = async (accId: string) => {
    if (!accId) return
    try {
      const res = await api.browserStatus(accId)
      setVmState(res.vm_state || 'UNKNOWN')
      setBrowserOpen(Boolean(res.browser_open))
      if (res.current_url) {
        setCurrentUrl(res.current_url)
        setUrlInput(res.current_url)
      }
      if (res.browser_open) {
        const snap = await api.browserScreenshot(accId)
        if (snap.screenshot_b64) {
          setScreenshot(snap.screenshot_b64)
          setPageTitle(snap.title || '')
        }
      } else {
        setScreenshot('')
      }
    } catch {
      // silent
    }
  }

  useEffect(() => {
    if (selectedId) {
      checkStatus(selectedId)
    }
  }, [selectedId])

  useEffect(() => {
    if (!autoRefresh || !browserOpen || !selectedId) return
    const t = setInterval(async () => {
      try {
        const snap = await api.browserScreenshot(selectedId)
        if (snap.ok && snap.screenshot_b64) {
          setScreenshot(snap.screenshot_b64)
          if (snap.url) setCurrentUrl(snap.url)
          if (snap.title) setPageTitle(snap.title)
        }
      } catch {
        // ignore
      }
    }, 3000)
    return () => clearInterval(t)
  }, [autoRefresh, browserOpen, selectedId])

  const handleOpenOrNavigate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!selectedId) return
    setLoading(true)
    try {
      const targetUrl = urlInput.trim() || 'https://muse.ai/'
      const res = browserOpen
        ? await api.browserNavigate(selectedId, targetUrl)
        : await api.browserOpen(selectedId, targetUrl, true)
      setBrowserOpen(true)
      setScreenshot(res.screenshot_b64)
      setCurrentUrl(res.url || targetUrl)
      setUrlInput(res.url || targetUrl)
      setPageTitle(res.title || '')
      if ('vm_state' in res && res.vm_state) setVmState(String(res.vm_state))
      if (onRefreshAccounts) onRefreshAccounts()
    } catch (err: any) {
      onToast('Gagal membuka URL: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleStop = async () => {
    if (!selectedId) return
    setLoading(true)
    try {
      await api.browserStop(selectedId)
      setBrowserOpen(false)
      setScreenshot('')
      setVmState('SLEEP')
      setAutoRefresh(false)
      onToast('Browser & sesi VM dimatikan (Sleep)', 'info')
      if (onRefreshAccounts) onRefreshAccounts()
    } catch (err: any) {
      onToast('Gagal mematikan: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleTakeover = async () => {
    if (!selectedId) return
    try {
      const res = await api.browserTakeover(selectedId, urlInput.trim() || 'https://muse.ai/')
      onToast(res.message || 'Jendela Chrome desktop dibuka untuk ambil alih!', 'success')
    } catch (err: any) {
      onToast('Gagal ambil alih Chrome: ' + err.message, 'error')
    }
  }

  const handleImageClick = async (e: React.MouseEvent<HTMLImageElement>) => {
    if (!selectedId || !browserOpen || !imgRef.current) return
    const rect = imgRef.current.getBoundingClientRect()
    const scaleX = 1280 / rect.width
    const scaleY = 760 / rect.height
    const x = Math.round((e.clientX - rect.left) * scaleX)
    const y = Math.round((e.clientY - rect.top) * scaleY)
    setLoading(true)
    try {
      const res = await api.browserInteract(selectedId, { action: 'click', x, y })
      setScreenshot(res.screenshot_b64)
      if (res.url) {
        setCurrentUrl(res.url)
        setUrlInput(res.url)
      }
    } catch (err: any) {
      onToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleInteract = async (payload: { action: string; delta_y?: number; text?: string; key?: string }) => {
    if (!selectedId || !browserOpen) return
    setLoading(true)
    try {
      const res = await api.browserInteract(selectedId, payload)
      setScreenshot(res.screenshot_b64)
      if (res.url) {
        setCurrentUrl(res.url)
        setUrlInput(res.url)
      }
    } catch (err: any) {
      onToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const isRunning = vmState === 'RUNNING'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Bar: Pilih Muse + Status VM + Kontrol */}
      <div className="card" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '14px 18px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MonitorPlay size={20} color="#60a5fa" />
            <span style={{ fontWeight: 700, fontSize: '15px' }}>Browser & VM Muse</span>
          </div>

          <select
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontWeight: 600,
              minWidth: '170px',
            }}
          >
            {connectedAccounts.length === 0 ? (
              <option value="">Tidak ada Muse terhubung</option>
            ) : (
              connectedAccounts.map(acc => (
                <option key={acc.id} value={acc.id}>
                  {acc.display_name} ({acc.plan})
                </option>
              ))
            )}
          </select>

          {/* Status VM Badge */}
          <span className={`badge ${isRunning ? 'badge-green' : 'badge-yellow'}`} style={{ fontSize: '12px' }}>
            <Cpu size={12} />
            <span>VM: {isRunning ? 'Berjalan (RUNNING)' : vmState === 'SLEEP' ? 'Sleep / Tidur' : vmState}</span>
          </span>

          <button
            className="btn btn-secondary"
            onClick={() => selectedId && checkStatus(selectedId)}
            style={{ fontSize: '12px', padding: '6px 10px' }}
            title="Cek ulang status VM nyata dari muse.ai"
          >
            <RefreshCw size={13} />
            <span>Cek Status</span>
          </button>
        </div>

        {/* Action Buttons: Nyalakan / Ambil Alih / Matikan */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary"
            onClick={() => handleOpenOrNavigate()}
            disabled={!selectedAcc || loading}
            style={{ fontSize: '12px' }}
          >
            <Power size={14} />
            <span>{browserOpen ? 'Muat Ulang / Buka' : 'Nyalakan & Buka Browser'}</span>
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleTakeover}
            disabled={!selectedAcc}
            style={{ fontSize: '12px' }}
            title="Buka jendela Google Chrome nyata di desktop Anda dengan login akun ini"
          >
            <ExternalLink size={14} />
            <span>Ambil Alih (Chrome Desktop)</span>
          </button>

          <button
            className="btn btn-danger"
            onClick={handleStop}
            disabled={!selectedAcc || !browserOpen || loading}
            style={{ fontSize: '12px' }}
          >
            <PowerOff size={14} />
            <span>Matikan</span>
          </button>
        </div>
      </div>

      {/* Chrome-like Browser Window */}
      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--border)' }}>
        {/* Chrome Address Bar */}
        <form
          onSubmit={handleOpenOrNavigate}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            background: '#1e2430',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleInteract({ action: 'back' })}
            disabled={!browserOpen || loading}
            style={{ padding: '6px 8px' }}
            title="Kembali"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleInteract({ action: 'reload' })}
            disabled={!browserOpen || loading}
            style={{ padding: '6px 8px' }}
            title="Muat Ulang"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
          </button>

          <div style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            background: '#0f131a',
            border: '1px solid var(--border)',
            borderRadius: '20px',
            padding: '4px 12px',
            gap: '8px',
          }}>
            <Globe size={14} color="#60a5fa" />
            <input
              type="text"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="Masukkan URL (contoh: https://muse.ai/ atau https://google.com)"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: '#f8fafc',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={!selectedAcc || loading} style={{ padding: '6px 14px', fontSize: '12px' }}>
            Buka URL
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={e => setAutoRefresh(e.target.checked)}
            />
            <span>Live</span>
          </label>
        </form>

        {/* Browser Viewport */}
        <div style={{
          background: '#090c10',
          minHeight: '460px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}>
          {screenshot ? (
            <img
              ref={imgRef}
              src={`data:image/jpeg;base64,${screenshot}`}
              alt={pageTitle || currentUrl}
              onClick={handleImageClick}
              style={{
                width: '100%',
                maxWidth: '1280px',
                height: 'auto',
                display: 'block',
                cursor: 'crosshair',
              }}
            />
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px' }}>
              <Globe size={44} style={{ opacity: 0.25, marginBottom: '12px' }} />
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {selectedAcc ? `Browser untuk ${selectedAcc.display_name} belum dibuka` : 'Pilih akun Muse yang terhubung'}
              </div>
              <div style={{ fontSize: '12px', marginBottom: '16px' }}>
                Masukkan URL di atas lalu klik "Buka URL" atau klik "Nyalakan & Buka Browser".
              </div>
            </div>
          )}
        </div>

        {/* Bottom Remote Keyboard & Scroll Controls */}
        {browserOpen && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            background: '#161b22',
            borderTop: '1px solid var(--border)',
            flexWrap: 'wrap',
          }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleInteract({ action: 'scroll', delta_y: -350 })}
              style={{ fontSize: '11px', padding: '5px 10px' }}
            >
              <ArrowUp size={12} /> Scroll Atas
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleInteract({ action: 'scroll', delta_y: 350 })}
              style={{ fontSize: '11px', padding: '5px 10px' }}
            >
              <ArrowDown size={12} /> Scroll Bawah
            </button>

            <input
              type="text"
              value={typeText}
              onChange={e => setTypeText(e.target.value)}
              placeholder="Ketik teks ke halaman browser lalu kirim..."
              style={{
                flex: 1,
                minWidth: '200px',
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontSize: '12px',
              }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (typeText) {
                  handleInteract({ action: 'type', text: typeText })
                  setTypeText('')
                }
              }}
              style={{ fontSize: '11px', padding: '6px 12px' }}
            >
              <Send size={12} /> Ketik
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleInteract({ action: 'key', key: 'Enter' })}
              style={{ fontSize: '11px', padding: '6px 12px' }}
            >
              Enter ↵
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
