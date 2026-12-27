import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ConversationMeta } from '@shared/types'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} 小时前`
  const day = Math.floor(hr / 24)
  if (day === 1) return '昨天'
  if (day < 7) return `${day} 天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`
}

export function newId(): string {
  return crypto.randomUUID()
}

export interface ConvGroup {
  label: string
  items: ConversationMeta[]
}

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function groupConversations(metas: ConversationMeta[], now = Date.now()): ConvGroup[] {
  const today = startOfDay(now)
  const yesterday = today - 86400000
  const weekAgo = today - 6 * 86400000
  const monthAgo = today - 29 * 86400000

  const nonEmpty = metas
    .filter((m) => m.messageCount > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)

  const buckets: ConvGroup[] = [
    { label: '已置顶', items: [] },
    { label: '今天', items: [] },
    { label: '昨天', items: [] },
    { label: '过去 7 天', items: [] },
    { label: '过去 30 天', items: [] },
    { label: '更早', items: [] }
  ]

  for (const m of nonEmpty) {
    if (m.pinned) buckets[0].items.push(m)
    else if (m.updatedAt >= today) buckets[1].items.push(m)
    else if (m.updatedAt >= yesterday) buckets[2].items.push(m)
    else if (m.updatedAt >= weekAgo) buckets[3].items.push(m)
    else if (m.updatedAt >= monthAgo) buckets[4].items.push(m)
    else buckets[5].items.push(m)
  }

  return buckets.filter((b) => b.items.length > 0)
}

export function estimateTokens(text: string): number {
  if (!text) return 0
  let cjk = 0
  let other = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (code === 0x3000 || (code >= 0x2e80 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff) || (code >= 0xff00 && code <= 0xffef)) {
      cjk++
    } else if (!/\s/.test(ch)) {
      other++
    }
  }
  return Math.ceil(cjk + other * 0.28)
}

export function formatTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}
