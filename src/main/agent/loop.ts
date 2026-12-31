import { randomUUID } from 'crypto'
import type { AgentStep, AgentToolCall, Conversation, Provider } from '../../shared/types'
import { sendChat, type HistoryMessage, type SendHandlers } from '../api/client'
import {
  executeAgentTool,
  MAX_AGENT_ROUNDS,
  publicStep,
  requiresApproval
} from './tools'

export interface AgentRunOptions {
  provider: Provider
  model: string
  conversation: Conversation
  history: HistoryMessage[]
  workspace: string
  signal: AbortSignal
  handlers: Omit<SendHandlers, 'onToolCall'>
  onStep: (step: AgentStep) => void | Promise<void>
  requestApproval: (step: AgentStep) => Promise<boolean>
}

interface RoundResult {
  kind: 'done' | 'error' | 'aborted'
  calls: AgentToolCall[]
  message?: string
}

/**
 * Open harness loop: model -> native tool calls -> local results -> model.
 * Only the current turn's tool transcript is sent internally; the visible chat
 * history and every tool definition remain inspectable in request previews.
 */
export async function runAgent(options: AgentRunOptions): Promise<void> {
  const {
    provider, model, conversation, workspace, signal, handlers, onStep, requestApproval
  } = options
  const transcript: HistoryMessage[] = [...options.history]

  for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
    if (signal.aborted) {
      handlers.onAborted()
      return
    }
    const calls: AgentToolCall[] = []
    let roundText = ''
    const result = await new Promise<RoundResult>((resolve) => {
      let settled = false
      const done = (r: RoundResult): void => {
        if (settled) return
        settled = true
        resolve(r)
      }
      void sendChat(provider, model, transcript, conversation, signal, {
        onRequest: handlers.onRequest,
        onDelta: (text) => {
          roundText += text
          handlers.onDelta(text)
        },
        onReasoning: handlers.onReasoning,
        onToolCall: (call) => calls.push(call),
        onDone: () => done({ kind: 'done', calls: [...calls] }),
        onError: (message) => done({ kind: 'error', calls: [], message }),
        onAborted: () => done({ kind: 'aborted', calls: [] })
      }).catch((e) => done({ kind: 'error', calls: [], message: String((e as Error)?.message ?? e) }))
    })

    if (result.kind === 'aborted') {
      handlers.onAborted()
      return
    }
    if (result.kind === 'error') {
      handlers.onError(result.message ?? 'Agent 请求失败')
      return
    }
    if (result.calls.length === 0) {
      handlers.onDone()
      return
    }

    transcript.push({ role: 'assistant', content: roundText, toolCalls: result.calls })
    for (const call of result.calls) {
      if (signal.aborted) {
        handlers.onAborted()
        return
      }
      const step: AgentStep = {
        id: call.id || randomUUID(),
        name: call.name,
        arguments: call.arguments,
        status: requiresApproval(call.name) ? 'awaiting_approval' : 'running',
        startedAt: Date.now()
      }

      let toolText = ''
      if (requiresApproval(call.name)) {
        await onStep(publicStep(step))
        const approved = await requestApproval(step)
        if (signal.aborted) {
          handlers.onAborted()
          return
        }
        if (!approved) {
          step.status = 'rejected'
          step.summary = '用户未批准此操作'
          step.output = '用户拒绝了本次工具调用。不要重复请求同一操作；请说明无法完成的部分或提出其他方案。'
          step.finishedAt = Date.now()
          await onStep(publicStep(step))
          transcript.push({ role: 'tool', toolCallId: call.id, content: step.output })
          continue
        }
      }

      step.status = 'running'
      await onStep(publicStep(step))
      try {
        const executed = await executeAgentTool(call, workspace, signal)
        step.status = 'done'
        step.summary = executed.summary
        step.output = executed.output
        toolText = executed.output
      } catch (e) {
        step.status = 'error'
        step.summary = '工具执行失败'
        step.output = String((e as Error)?.message ?? e)
        toolText = `工具执行失败：${step.output}`
      }
      step.finishedAt = Date.now()
      await onStep(publicStep(step))
      transcript.push({ role: 'tool', toolCallId: call.id, content: toolText })
    }
  }

  handlers.onError(`Agent 已达到 ${MAX_AGENT_ROUNDS} 轮工具调用上限。请缩小任务范围，或根据已有结果继续追问。`)
}
