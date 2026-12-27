/** Incremental SSE parser: feed decoded text chunks, get `data:` payloads. */
export function createSseParser(onData: (data: string) => void): {
  push: (chunk: string) => void
  flush: () => void
} {
  let buf = ''
  const handleBlock = (block: string): void => {
    const lines = block.split('\n')
    const dataLines: string[] = []
    for (const line of lines) {
      if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
    }
    if (dataLines.length > 0) onData(dataLines.join('\n'))
  }
  return {
    push(chunk: string): void {
      buf += chunk.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
      let idx: number
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, idx)
        buf = buf.slice(idx + 2)
        if (block.trim()) handleBlock(block)
      }
    },
    flush(): void {
      if (buf.trim()) {
        handleBlock(buf)
        buf = ''
      }
    }
  }
}
