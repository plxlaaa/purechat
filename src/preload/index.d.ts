import type { PureChatApi } from './index'

declare global {
  interface Window {
    api: PureChatApi
  }
}

export {}
