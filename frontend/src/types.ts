export interface Account {
  id: string
  identity_key: string
  display_name: string
  role: 'manager' | 'member'
  plan: string
  limit_used_pct: number | null
  limit_reset_at: string | null
  weekly_reset_label?: string | null
  bonus_token_balance: number
  extra_left?: string | null
  muse_joined_at: string | null
  connected_at: string | null
  redeem_status: 'sudah' | 'belum' | 'di_luar_jendela'
  token_fingerprint: string | null
  auth_status: 'terhubung' | 'terputus' | 'menunggu_verifikasi' | 'token_kedaluwarsa'
  health_status: 'sehat' | 'bermasalah' | 'belum_dites'
  last_used_at: string | null
  use_count: number
  online_status: 'online' | 'bekerja' | 'idle' | 'offline'
  vm_state?: string | null
}

export interface Task {
  id: string
  title: string
  brief: string | null
  kind: 'chat' | 'riset' | 'browser' | 'dokumen' | 'lainnya'
  mode: 'ditugaskan' | 'claim' | 'semua'
  status: 'baru' | 'antre' | 'dikerjakan' | 'selesai' | 'gagal' | 'dibatalkan'
  is_always?: boolean
  created_by: string
  manager_note: string | null
  idempotency_key: string
  priority: number
  room_id: string | null
  created_at: string
  updated_at: string
  pelaksana?: Account[]
}

export interface TaskTemplate {
  id: string
  name: string
  brief: string
  kind: 'chat' | 'riset' | 'browser' | 'dokumen' | 'lainnya'
  mode: 'ditugaskan' | 'claim' | 'semua'
  usage_count: number
  last_used_at: string | null
}

export interface NotificationItem {
  id: string
  recipient: string
  type: string
  title: string
  body: string
  data: any
  read: boolean
  created_at: string
}

export interface Room {
  id: string
  kind: 'utama' | 'privat' | 'tugas'
  task_id: string | null
  title: string
  updated_at: string
}

export interface Message {
  id: string
  room_id: string
  sender_kind: 'owner' | 'account' | 'system'
  sender_id: string | null
  sender_name?: string | null
  recipient_name?: string | null
  body: string
  created_at: string
}

export interface Tip {
  id: string
  author_account_id: string
  title: string
  body: string
  category: string | null
  pinned_by_manager: boolean
  upvote_count: number
  created_at: string
  author?: {
    id: string
    display_name: string
  }
}

export interface PoolStatus {
  pool: {
    connected: number
    healthy: number
    at_limit: number
    disconnected: number
  }
  tasks: {
    working: number
    queued: number
    completed_today: number
  }
}
