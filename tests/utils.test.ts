import { describe, expect, it } from 'vitest'
import type { ConversationMeta } from '../src/shared/types'
import { estimateTokens, formatTokens, groupConversations } from '../src/renderer/lib/utils'

function meta(id: string, updatedAt: number, extra: Partial<ConversationMeta> = {}): ConversationMeta {
  return {
    id,
    title: id,
    providerId: null,
    model: null,
    systemPrompt: '',
    temperature: null,
    maxTokens: null,
    topP: null,
    createdAt: updatedAt,
    updatedAt,
    messageCount: 2,
    preview: '',
    ...extra
  }
}

describe('groupConversations', () => {
  const now = new Date(2026, 11, 27, 12, 0, 0).getTime()
  const todayMorning = new Date(2026, 11, 27, 9, 0, 0).getTime()
  const yesterday = new Date(2026, 11, 26, 15, 0, 0).getTime()
  const threeDaysAgo = new Date(2026, 11, 24, 12, 0, 0).getTime()
  const tenDaysAgo = new Date(2026, 11, 17, 12, 0, 0).getTime()
  const sixtyDaysAgo = new Date(2026, 9, 28, 12, 0, 0).getTime()

  it('过滤空会话，置顶在最前，其余按时间分组并降序排列', () => {
    const groups = groupConversations(
      [
        meta('old', sixtyDaysAgo),
        meta('month', tenDaysAgo),
        meta('empty', now, { messageCount: 0 }),
        meta('week', threeDaysAgo),
        meta('today', todayMorning),
        meta('pinned-old', sixtyDaysAgo, { pinned: true }),
        meta('yesterday', yesterday),
        meta('pinned-new', now, { pinned: true })
      ],
      now
    )

    expect(groups.map((g) => g.label)).toEqual([
      '已置顶', '今天', '昨天', '过去 7 天', '过去 30 天', '更早'
    ])
    expect(groups[0].items.map((m) => m.id)).toEqual(['pinned-new', 'pinned-old'])
    expect(groups[1].items.map((m) => m.id)).toEqual(['today'])
    expect(groups[2].items.map((m) => m.id)).toEqual(['yesterday'])
    expect(groups[3].items.map((m) => m.id)).toEqual(['week'])
    expect(groups[4].items.map((m) => m.id)).toEqual(['month'])
    expect(groups[5].items.map((m) => m.id)).toEqual(['old'])
  })

  it('不输出空分组', () => {
    const groups = groupConversations([meta('today', todayMorning)], now)
    expect(groups).toHaveLength(1)
    expect(groups[0].label).toBe('今天')
  })
})

describe('token 估算与格式化', () => {
  it('estimateTokens 空串为 0，中文密度高于同长度英文', () => {
    expect(estimateTokens('')).toBe(0)
    const zh = estimateTokens('你好世界今天天气不错')
    const en = estimateTokens('hello world this is a test')
    expect(zh).toBeGreaterThan(0)
    expect(zh / 8).toBeGreaterThan(en / 24)
  })

  it('formatTokens 千位缩写', () => {
    expect(formatTokens(0)).toBe('0')
    expect(formatTokens(999)).toBe('999')
    expect(formatTokens(1500)).toBe('1.5k')
  })
})
