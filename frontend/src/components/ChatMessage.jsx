import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Bot, Check, Copy, RefreshCw, User, Wrench } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

function formatTime(isoString) {
  if (!isoString) return ''
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function CodeBlock({ language, code, isDark }) {
  const [copied, setCopied] = useState(false)

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between bg-zinc-100 px-3 py-1.5 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
        <span className="font-mono uppercase tracking-wider">{language || 'text'}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors hover:bg-zinc-200 dark:hover:bg-zinc-800"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={isDark ? oneDark : oneLight}
        customStyle={{
          margin: 0,
          padding: '0.875rem',
          fontSize: '0.825rem',
          lineHeight: '1.5',
          background: isDark ? '#09090b' : '#fafafa',
        }}
        PreTag="div"
      >
        {code}
      </SyntaxHighlighter>
    </div>
  )
}

export default function ChatMessage({
  message,
  isLastAssistant,
  onRegenerate,
  activeTool,
  isGenerating,
}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const [copied, setCopied] = useState(false)

  const isUser = message.role === 'user'
  const isWaitingForTokens = !isUser && message.streaming && !message.content

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-[85%] items-start gap-2.5 sm:max-w-[75%]">
          <div className="flex flex-col items-end">
            <div className="rounded-2xl rounded-tr-sm bg-emerald-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-xs">
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            </div>
            {message.timestamp && (
              <span className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
                {formatTime(message.timestamp)}
              </span>
            )}
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            <User className="h-4 w-4" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start">
      <div className="flex max-w-[92%] items-start gap-3 sm:max-w-[82%]">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-emerald-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-emerald-400">
          <Bot className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="rounded-2xl rounded-tl-sm border border-zinc-200/80 bg-white px-4 py-3 text-sm text-zinc-800 dark:border-zinc-800/80 dark:bg-zinc-900/70 dark:text-zinc-100">
            {activeTool && message.streaming && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <Wrench className="h-3.5 w-3.5 animate-spin" />
                <span>Running tool: {activeTool}</span>
              </div>
            )}

            {isWaitingForTokens ? (
              <div className="flex items-center gap-1.5 py-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400" />
              </div>
            ) : (
              <div className="markdown-body break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    code({ inline, className, children, ...props }) {
                      const match = /language-(\w+)/.exec(className || '')
                      const codeText = String(children).replace(/\n$/, '')
                      if (!inline && (match || codeText.includes('\n'))) {
                        return (
                          <CodeBlock
                            language={match ? match[1] : 'text'}
                            code={codeText}
                            isDark={isDark}
                          />
                        )
                      }
                      return (
                        <code
                          className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.825em] text-emerald-700 dark:bg-zinc-800 dark:text-emerald-300"
                          {...props}
                        >
                          {children}
                        </code>
                      )
                    },
                  }}
                >
                  {message.content || ''}
                </ReactMarkdown>
              </div>
            )}
          </div>

          {/* Footer: timestamp, token usage, copy & regenerate */}
          {!message.streaming && (
            <div className="mt-1.5 flex flex-wrap items-center gap-3 px-1 text-[11px] text-zinc-400 dark:text-zinc-500">
              {message.timestamp && <span>{formatTime(message.timestamp)}</span>}

              {message.token_usage?.total_tokens > 0 && (
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:bg-zinc-800/80 dark:text-zinc-400">
                  {message.token_usage.total_tokens} tokens
                </span>
              )}

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  title="Copy response"
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                {isLastAssistant && !isGenerating && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    title="Regenerate response"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
