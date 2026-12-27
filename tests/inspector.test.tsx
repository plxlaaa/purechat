// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Conversation, RequestPreview } from '../src/shared/types'
import { useApp } from '../src/renderer/state/store'
import { Inspector } from '../src/renderer/features/chat/Inspector'

const conv: Conversation = {
  id: 'c-insp',
  title: '检查器测试',
  providerId: 'p1',
  model: 'gpt-test',
  systemPrompt: '',
  temperature: null,
  maxTokens: null,
  topP: null,
  messages: [{ id: 'm1', role: 'user', content: '你好', createdAt: 1 }],
  createdAt: 1,
  updatedAt: 1
}

const previewPayload: RequestPreview = {
  url: 'https://relay.example.com/v1/chat/completions',
  format: 'chat',
  providerName: '测试中转站',
  autoFallback: true,
  body: {
    model: 'gpt-test',
    messages: [{ role: 'user', content: '你好' }],
    stream: true
  }
}

describe('Inspector 请求检查器', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    })) as unknown as typeof window.matchMedia
    Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || vi.fn()
    useApp.setState({ inspectorOpen: true, lastRequest: null })
    ;(window as unknown as { api: unknown }).api = {
      previewRequest: vi.fn().mockResolvedValue(previewPayload)
    }
  })

  afterEach(() => {
    cleanup()
    useApp.setState({ inspectorOpen: false, lastRequest: null })
  })

  it('默认展示实时预览：0 条 System、不泄露 Key，并携带草稿调用预览', async () => {
    const apiMock = (window as unknown as { api: { previewRequest: ReturnType<typeof vi.fn> } }).api.previewRequest
    render(<Inspector draftText="边界草稿" effectiveConv={conv} onOpenConvSettings={() => {}} />)
    expect(screen.getByText('预览 · 尚未发送')).toBeTruthy()
    expect(await screen.findByText('0 条 System 提示词')).toBeTruthy()
    expect(screen.getByText('无任何隐藏注入')).toBeTruthy()
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(conv, '边界草稿', undefined))
    expect(document.body.textContent).not.toContain('sk-')
    expect(document.body.textContent).toContain('预览 · 尚未发送')
  })

  it('无实发记录时切到「上次实发」显示空态，绝不把预览冒充实发', async () => {
    render(<Inspector draftText="" effectiveConv={conv} onOpenConvSettings={() => {}} />)
    await screen.findByText('0 条 System 提示词')
    const sentTab = screen.getByRole('button', { name: '上次实发' })
    fireEvent.click(sentTab)
    expect(sentTab.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('还没有已发送的请求')).toBeTruthy()
    expect(screen.queryByText('Request Body')).toBeNull()
    expect(screen.getByText('预览 · 尚未发送')).toBeTruthy()
  })
})
