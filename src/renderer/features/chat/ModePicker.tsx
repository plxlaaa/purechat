import { Bot, Check, ChevronDown, FolderOpen, MessageSquare } from 'lucide-react'
import type { HarnessMode } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

export function ModePicker({
  mode,
  workspace,
  disabled,
  onModeChange,
  onChooseWorkspace
}: {
  mode: HarnessMode
  workspace?: string
  disabled?: boolean
  onModeChange: (mode: HarnessMode) => void
  onChooseWorkspace: () => void
}): React.ReactElement {
  const agent = mode === 'agent'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label="对话模式"
          data-testid="mode-picker"
          title={agent ? `Agent 模式${workspace ? ` · ${workspace}` : ''}` : '纯净对话模式'}
          className="h-8 max-w-[150px] gap-1.5 rounded-lg px-2.5 text-[12.5px] text-ink-2"
        >
          {agent ? <Bot size={15} /> : <MessageSquare size={15} />}
          <span className="truncate">{agent ? 'Agent' : '纯净对话'}</span>
          <ChevronDown size={12} className="shrink-0 text-ink-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[292px] p-1.5">
        <DropdownMenuLabel>对话 Harness</DropdownMenuLabel>
        <DropdownMenuItem className="items-start py-2.5" onSelect={() => onModeChange('agent')}>
          <Bot className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2 font-medium">
              Agent {agent && <Check size={14} />}
            </span>
            <span className="mt-1 block text-[11.5px] leading-4 text-ink-3">默认模式 · 5 个本机工具 · 模型需支持工具调用</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem className="items-start py-2.5" onSelect={() => onModeChange('chat')}>
          <MessageSquare className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2 font-medium">
              纯净对话 {!agent && <Check size={14} />}
            </span>
            <span className="mt-1 block text-[11.5px] leading-4 text-ink-3">无内置提示词与工具，仅发送自定义 System 和历史</span>
          </span>
        </DropdownMenuItem>
        {agent && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="items-start py-2.5" onSelect={onChooseWorkspace}>
              <FolderOpen className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="font-medium">选择工作目录</span>
                <span className="mt-1 block break-all text-[11px] leading-4 text-ink-3">
                  {workspace || '默认：文档 / PureChat Workspace'}
                </span>
              </span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
