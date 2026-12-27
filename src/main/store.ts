import { app, safeStorage } from 'electron'
import { promises as fs } from 'fs'
import path from 'path'
import {
  Conversation,
  ConversationMeta,
  ConversationSearchResult,
  DEFAULT_SETTINGS,
  Provider,
  Settings
} from '../shared/types'

function dataDir(): string {
  return path.join(app.getPath('userData'), 'data')
}
function convDir(): string {
  return path.join(dataDir(), 'conversations')
}
async function ensureDir(p: string): Promise<void> {
  await fs.mkdir(p, { recursive: true })
}
async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T
  } catch {
    return fallback
  }
}
async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  await ensureDir(path.dirname(file))
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(tmp, file)
}

/* ---------- settings ---------- */
export async function getSettings(): Promise<Settings> {
  const s = await readJson<Partial<Settings>>(path.join(dataDir(), 'settings.json'), {})
  return { ...DEFAULT_SETTINGS, ...s }
}
export async function saveSettings(s: Settings): Promise<void> {
  await writeJsonAtomic(path.join(dataDir(), 'settings.json'), s)
}

/* ---------- providers (API keys encrypted at rest via OS safeStorage) ---------- */
interface StoredProvider extends Omit<Provider, 'apiKey'> {
  apiKey?: string
  apiKeyEnc?: string
}
function encryptKey(key: string): Partial<StoredProvider> {
  if (!key) return {}
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return { apiKeyEnc: safeStorage.encryptString(key).toString('base64') }
    }
  } catch {
    /* fall through to plaintext */
  }
  return { apiKey: key }
}
function decryptKey(sp: StoredProvider): string {
  if (sp.apiKeyEnc) {
    try {
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(sp.apiKeyEnc, 'base64'))
      }
    } catch {
      return ''
    }
  }
  return sp.apiKey ?? ''
}
function providersFile(): string {
  return path.join(dataDir(), 'providers.json')
}
export async function listProviders(): Promise<Provider[]> {
  const stored = await readJson<StoredProvider[]>(providersFile(), [])
  return stored.map((sp) => ({ ...sp, apiKey: decryptKey(sp) }))
}
export async function getProvider(id: string): Promise<Provider | null> {
  const all = await listProviders()
  return all.find((p) => p.id === id) ?? null
}
export async function saveProvider(p: Provider): Promise<void> {
  const stored = await readJson<StoredProvider[]>(providersFile(), [])
  const { apiKey, ...rest } = p
  const entry: StoredProvider = { ...rest, ...encryptKey(apiKey) }
  const idx = stored.findIndex((x) => x.id === p.id)
  if (idx >= 0) stored[idx] = entry
  else stored.push(entry)
  await writeJsonAtomic(providersFile(), stored)
}
export async function deleteProvider(id: string): Promise<void> {
  const stored = await readJson<StoredProvider[]>(providersFile(), [])
  await writeJsonAtomic(
    providersFile(),
    stored.filter((x) => x.id !== id)
  )
}

/* ---------- conversations ---------- */
function toMeta(c: Conversation): ConversationMeta {
  const { messages, ...rest } = c
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')
  return {
    ...rest,
    messageCount: messages.length,
    preview: (lastUser?.content ?? '').replace(/\s+/g, ' ').slice(0, 60)
  }
}

export async function listConversationMeta(): Promise<ConversationMeta[]> {
  await ensureDir(convDir())
  const files = await fs.readdir(convDir())
  const metas: ConversationMeta[] = []
  for (const f of files) {
    if (!f.endsWith('.json')) continue
    const c = await readJson<Conversation | null>(path.join(convDir(), f), null)
    if (!c || !Array.isArray(c.messages)) continue
    metas.push(toMeta(c))
  }
  return metas.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getConversation(id: string): Promise<Conversation | null> {
  if (!/^[a-zA-Z0-9-]+$/.test(id)) return null
  const c = await readJson<Conversation | null>(path.join(convDir(), `${id}.json`), null)
  return c && Array.isArray(c.messages) ? c : null
}

export async function saveConversation(c: Conversation): Promise<void> {
  if (!c || !/^[a-zA-Z0-9-]+$/.test(c.id)) throw new Error('非法的会话 ID')
  await writeJsonAtomic(path.join(convDir(), `${c.id}.json`), c)
}

export async function deleteConversation(id: string): Promise<void> {
  if (!/^[a-zA-Z0-9-]+$/.test(id)) return
  try {
    await fs.unlink(path.join(convDir(), `${id}.json`))
  } catch {
    /* already gone */
  }
}

function makeSnippet(text: string, q: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const idx = flat.toLowerCase().indexOf(q.toLowerCase())
  if (idx < 0) return flat.slice(0, 90)
  const start = Math.max(0, idx - 32)
  const end = Math.min(flat.length, idx + q.length + 56)
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`
}

export async function searchConversations(query: string): Promise<ConversationSearchResult[]> {
  await ensureDir(convDir())
  const q = (query ?? '').trim()
  const files = await fs.readdir(convDir())
  const convs: Conversation[] = []
  for (const f of files) {
    if (!f.endsWith('.json')) continue
    const c = await readJson<Conversation | null>(path.join(convDir(), f), null)
    if (c && Array.isArray(c.messages)) convs.push(c)
  }
  convs.sort((a, b) => b.updatedAt - a.updatedAt)

  if (!q) {
    return convs
      .filter((c) => c.messages.length > 0)
      .slice(0, 10)
      .map((c) => ({ meta: toMeta(c), snippet: toMeta(c).preview }))
  }

  const ql = q.toLowerCase()
  const out: ConversationSearchResult[] = []
  for (const c of convs) {
    if (c.messages.length === 0) continue
    const meta = toMeta(c)
    const titleHit = c.title.toLowerCase().includes(ql)
    const modelHit = (c.model ?? '').toLowerCase().includes(ql)
    let snippet = ''
    for (const m of c.messages) {
      if (m.content && m.content.toLowerCase().includes(ql)) {
        snippet = makeSnippet(m.content, q)
        break
      }
    }
    if (titleHit || modelHit || snippet) {
      if (!snippet) snippet = meta.preview || c.title
      out.push({ meta, snippet })
      if (out.length >= 50) break
    }
  }
  return out
}
