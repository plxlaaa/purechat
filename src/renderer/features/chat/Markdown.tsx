import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { CopyButton } from '@/components/lucian/CopyButton'

function extractText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement(node)) return extractText((node.props as { children?: React.ReactNode }).children)
  return ''
}

export const Markdown = React.memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          pre({ children }) {
            const codeEl = React.isValidElement(children) ? children : null
            const props = (codeEl?.props ?? {}) as { className?: string; children?: React.ReactNode }
            const lang = /language-([\w+-]+)/.exec(props.className ?? '')?.[1] ?? 'text'
            const raw = extractText(props.children).replace(/\n$/, '')
            return (
              <div className="code-wrap">
                <div className="code-head">
                  <span>{lang}</span>
                  <CopyButton text={raw} label="复制代码" />
                </div>
                <pre>{children}</pre>
              </div>
            )
          },
          table({ children }) {
            return (
              <div className="table-wrap">
                <table>{children}</table>
              </div>
            )
          },
          a({ children, href }) {
            return (
              <a
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  if (href) void window.api.openExternal(href)
                }}
              >
                {children}
              </a>
            )
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
})
