// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import App from '../src/renderer/App'

beforeAll(() => {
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

  const noop = () => () => {}
  ;(window as any).api = {
    getSettings: vi.fn().mockResolvedValue(DEFAULT_SETTINGS),
    saveSettings: vi.fn().mockResolvedValue(undefined),
    listProviders: vi.fn().mockResolvedValue([]),
    saveProvider: vi.fn(),
    deleteProvider: vi.fn(),
    fetchModels: vi.fn(),
    listConversations: vi.fn().mockResolvedValue([]),
    getConversation: vi.fn(),
    createConversation: vi.fn(),
    updateConversation: vi.fn(),
    deleteConversation: vi.fn(),
    send: vi.fn(),
    previewRequest: vi.fn().mockResolvedValue(null),
    regenerate: vi.fn(),
    abort: vi.fn(),
    onChatEvent: noop,
    exportConversation: vi.fn(),
    updater: {
      status: vi.fn().mockResolvedValue({ state: 'idle' }),
      check: vi.fn(),
      download: vi.fn(),
      install: vi.fn(),
      onStatus: noop
    },
    window: { minimize: vi.fn(), toggleMaximize: vi.fn(), close: vi.fn(), setOverlay: vi.fn() },
    appInfo: vi.fn().mockResolvedValue({ version: '1.0.0', platform: 'win32', packaged: true }),
    openExternal: vi.fn()
  }
})

describe('App 冒烟', () => {
  it('无中转站时渲染引导页', async () => {
    render(<App />)
    expect(await screen.findByText('欢迎使用 PureChat')).toBeTruthy()
    expect(screen.getByText('添加中转站')).toBeTruthy()
    expect(screen.getByText('PureChat')).toBeTruthy()
  })
})
