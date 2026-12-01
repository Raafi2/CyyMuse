import type { Account, Task, NotificationItem, Room, Message, Tip, PoolStatus } from './types'

const BASE_URL = '/api'

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...options.headers,
    },
    ...options,
  })

  if (!res.ok) {
    let errorMsg = `HTTP ${res.status}`
    try {
      const err = await res.json()
      errorMsg = err.error || err.message || errorMsg
    } catch {
      // ignore
    }
    throw new Error(errorMsg)
  }

  return res.json()
}

export const api = {
  // Health & Pool
  getHealth: () => request<PoolStatus & { status: string }>('/health'),
  getPoolStatus: () => request<{ pool: PoolStatus['pool'] }>('/accounts/pool-status'),
  getActivityLog: (limit = 20) => request<{ data: any[] }>(`/activity-log?limit=${limit}`),

  // Accounts
  getAccounts: (params?: { auth_status?: string; health_status?: string }) => {
    const qs = new URLSearchParams(params as any).toString()
    return request<{ data: Account[] }>(`/accounts${qs ? `?${qs}` : ''}`)
  },
  connectAccount: (data: { session_token: string; label?: string; muse_joined_at?: string }) =>
    request<{ data: Account }>('/accounts/connect', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  disconnectAccount: (id: string) =>
    request<{ ok: boolean }>(`/accounts/${id}/disconnect`, { method: 'POST' }),
  setManager: (id: string) =>
    request<{ data: Account }>(`/accounts/${id}/set-manager`, { method: 'POST' }),
  testAccount: (id: string) =>
    request<{ status: string; vm_state?: string }>(`/accounts/${id}/test`, { method: 'POST' }),
  syncQuota: (id: string) =>
    request<{ success: boolean; data: Account; message: string }>(`/accounts/${id}/sync-quota`, {
      method: 'POST',
    }),
  syncAllQuota: () =>
    request<{ success: boolean; updated_count: number; total_checked: number; results: any[] }>('/accounts/sync-all-quota', {
      method: 'POST',
    }),
  redeemCode: (id: string, code: string) =>
    request<{ success: boolean; data: Account; dialog_text?: string; message: string }>(`/accounts/${id}/redeem`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  // Browser & VM
  browserStatus: (accountId: string) =>
    request<{ ok: boolean; vm_state: string; browser_open: boolean; current_url: string; error?: string }>(`/browser/${accountId}/status`, {
      method: 'POST',
    }),
  browserOpen: (accountId: string, url = 'https://muse.ai/', wake_vm = true) =>
    request<{ ok: boolean; vm_state?: string; browser_open: boolean; url: string; title: string; screenshot_b64: string }>(`/browser/${accountId}/open`, {
      method: 'POST',
      body: JSON.stringify({ url, wake_vm }),
    }),
  browserNavigate: (accountId: string, url: string) =>
    request<{ ok: boolean; browser_open: boolean; url: string; title: string; screenshot_b64: string }>(`/browser/${accountId}/navigate`, {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  browserScreenshot: (accountId: string) =>
    request<{ ok: boolean; browser_open: boolean; url?: string; title?: string; screenshot_b64?: string }>(`/browser/${accountId}/screenshot`, {
      method: 'POST',
    }),
  browserInteract: (accountId: string, payload: { action: string; x?: number; y?: number; delta_y?: number; text?: string; key?: string }) =>
    request<{ ok: boolean; browser_open: boolean; url: string; title: string; screenshot_b64: string }>(`/browser/${accountId}/interact`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  browserTakeover: (accountId: string, url?: string) =>
    request<{ ok: boolean; message: string }>(`/browser/${accountId}/takeover`, {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  browserStop: (accountId: string) =>
    request<{ ok: boolean; browser_open: boolean; vm_state: string }>(`/browser/${accountId}/stop`, {
      method: 'POST',
    }),

  // Tasks
  getTasks: (params?: { status?: string }) => {
    const qs = new URLSearchParams(params as any).toString()
    return request<{ data: Task[] }>(`/tasks${qs ? `?${qs}` : ''}`)
  },
  createTask: (data: {
    title: string
    brief?: string
    kind?: string
    mode?: string
    account_id?: string
    template_id?: string
    priority?: number
  }) =>
    request<{ data: Task; duplicate?: boolean }>('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  cancelTask: (id: string) =>
    request<{ data: Task }>(`/tasks/${id}/cancel`, { method: 'POST' }),
  retryTask: (id: string) =>
    request<{ data: Task }>(`/tasks/${id}/retry`, { method: 'POST' }),

  // Notifications (Shopee style)
  getNotifications: (unread_only = false) =>
    request<{ data: NotificationItem[]; unread_count: number }>(
      `/notifications${unread_only ? '?unread_only=1' : ''}`
    ),
  getUnreadCount: () => request<{ unread_count: number }>('/notifications/unread-count'),
  markNotificationsRead: (ids: string[]) =>
    request<{ ok: boolean; unread_count: number }>('/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean; unread_count: number }>('/notifications/mark-all-read', {
      method: 'POST',
    }),

  // Chat
  getRooms: () => request<{ data: Room[] }>('/chat/rooms'),
  getOrCreatePrivateRoom: (accountId: string) =>
    request<{ data: Room }>(`/chat/private/${accountId}`, { method: 'POST' }),
  getMessages: (roomId: string, limit = 50) =>
    request<{ data: Message[] }>(`/chat/rooms/${roomId}/messages?limit=${limit}`),
  sendMessage: (
    roomId: string,
    body: string,
    senderKind: 'owner' | 'account' = 'owner',
    senderName = 'Owner',
    recipientName = 'Semua',
    options?: { recipient_ids?: string[]; is_task?: boolean; is_always?: boolean }
  ) =>
    request<{ data: Message; reply?: Message | null; replies?: Message[]; task?: Task | null; error?: string | null }>(`/chat/rooms/${roomId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        body,
        sender_kind: senderKind,
        sender_name: senderName,
        recipient_name: recipientName,
        ...options,
      }),
    }),

  // System Export & Import
  exportData: () => request<any>('/system/export'),
  importData: (payload: any) =>
    request<{ success: boolean; message: string; imported: any }>('/system/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  importDataFile: async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch(`${BASE_URL}/system/import`, {
      method: 'POST',
      body: formData,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || `HTTP ${res.status}`)
    }
    return res.json()
  },

  // Tips
  getTips: (sort: 'top' | 'new' = 'top') =>
    request<{ data: Tip[] }>(`/tips?sort=${sort}`),
  upvoteTip: (tipId: string, voterId: string) =>
    request<{ data: Tip; upvote_count: number }>(`/tips/${tipId}/upvote`, {
      method: 'POST',
      body: JSON.stringify({ voter_id: voterId }),
    }),
}
