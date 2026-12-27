import { describe, expect, it } from 'vitest'
import { createSseParser } from '../src/main/api/sse'

describe('SSE 解析', () => {
  it('跨 chunk 边界正确拼接', () => {
    const got: string[] = []
    const p = createSseParser((d) => got.push(d))
    p.push('data: {"a":')
    p.push('1}\n\ndata: {"b":2}\n')
    p.push('\n')
    expect(got).toEqual(['{"a":1}', '{"b":2}'])
  })

  it('支持 CRLF 与 [DONE]', () => {
    const got: string[] = []
    const p = createSseParser((d) => got.push(d))
    p.push('data: hello\r\n\r\ndata: [DONE]\r\n\r\n')
    expect(got).toEqual(['hello', '[DONE]'])
  })

  it('忽略注释与 event 行，多 data 行合并', () => {
    const got: string[] = []
    const p = createSseParser((d) => got.push(d))
    p.push(': keepalive\n\nevent: x\ndata: line1\ndata: line2\n\n')
    expect(got).toEqual(['line1\nline2'])
  })

  it('flush 处理无结尾空行的残留', () => {
    const got: string[] = []
    const p = createSseParser((d) => got.push(d))
    p.push('data: tail')
    p.flush()
    expect(got).toEqual(['tail'])
  })
})
