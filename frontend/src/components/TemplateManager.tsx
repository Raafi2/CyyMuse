import React, { useState } from 'react'
import { FileText, Plus, Play, Trash2, Sparkles, CheckSquare, Search } from 'lucide-react'
import type { TaskTemplate } from '../types'

interface TemplateManagerProps {
  templates: TaskTemplate[]
  onUseTemplate: (template: TaskTemplate) => void
  onCreateTemplate: (data: { name: string; brief: string; kind?: string; mode?: string }) => Promise<void>
  onDeleteTemplate: (id: string) => Promise<void>
}

export const TemplateManager: React.FC<TemplateManagerProps> = ({
  templates,
  onUseTemplate,
  onCreateTemplate,
  onDeleteTemplate,
}) => {
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [brief, setBrief] = useState('')
  const [kind, setKind] = useState('chat')
  const [mode, setMode] = useState('ditugaskan')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !brief.trim()) return
    setLoading(true)
    try {
      await onCreateTemplate({
        name: name.trim(),
        brief: brief.trim(),
        kind,
        mode,
      })
      setName('')
      setBrief('')
      setShowModal(false)
    } finally {
      setLoading(false)
    }
  }

  const filtered = templates.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.brief.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Template Tugas</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Jalankan tugas rutin dalam 1-klik tanpa perlu mengetik ulang instruksi.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '6px 12px',
          }}>
            <Search size={14} color="var(--text-muted)" />
            <input
              type="text"
              placeholder="Cari template..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '13px',
                outline: 'none',
                width: '160px',
              }}
            />
          </div>

          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} />
            <span>Tambah Template</span>
          </button>
        </div>
      </div>

      {/* Grid of Templates */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: '16px',
      }}>
        {filtered.map(t => (
          <div
            key={t.id}
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="badge badge-purple" style={{ textTransform: 'capitalize' }}>
                  {t.kind}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Dipakai {t.usage_count}x
                </span>
              </div>

              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {t.name}
              </h3>

              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {t.brief}
              </p>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '12px',
              borderTop: '1px solid var(--border)',
            }}>
              <button
                className="btn btn-primary"
                onClick={() => onUseTemplate(t)}
                style={{ fontSize: '12px', padding: '6px 14px' }}
              >
                <Play size={13} fill="currentColor" />
                <span>Gunakan Template</span>
              </button>

              <button
                onClick={() => onDeleteTemplate(t.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  transition: 'color 0.15s ease',
                }}
                title="Hapus Template"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Tambah Template */}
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
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '500px',
            padding: '24px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>Buat Template Baru</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '18px' }}>
              Simpan formula instruksi untuk tugas yang sering diulang.
            </p>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Nama Template</label>
                <input
                  type="text"
                  placeholder="Mis. Rangkum Notulen Rapat"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Template Brief / Prompt</label>
                <textarea
                  rows={4}
                  placeholder="Instruksi lengkap yang akan dijalankan..."
                  value={brief}
                  onChange={e => setBrief(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                    resize: 'vertical',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Jenis Tugas</label>
                <select
                  value={kind}
                  onChange={e => setKind(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                >
                  <option value="chat">Chat / Teks</option>
                  <option value="riset">Riset</option>
                  <option value="browser">Browser Cloud</option>
                  <option value="dokumen">Dokumen</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Menyimpan...' : 'Simpan Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
