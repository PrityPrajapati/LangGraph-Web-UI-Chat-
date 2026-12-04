import { useRef, useState } from 'react'
import { Mic, Paperclip, Send, Square } from 'lucide-react'

export default function ChatInput({
  onSend,
  onStop,
  isGenerating,
  disabled,
}) {
  const [value, setValue] = useState('')
  const textareaRef = useRef(null)

  const handleSubmit = (e) => {
    e?.preventDefault()
    if (!value.trim() || isGenerating || disabled) return
    onSend(value.trim())
    setValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleInput = (e) => {
    setValue(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }

  return (
    <div className="bg-white/90 px-4 pb-4 pt-2 backdrop-blur-md dark:bg-zinc-950/90">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-zinc-200 bg-white px-3 py-2.5 shadow-sm transition-all focus-within:border-emerald-500/60 focus-within:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:focus-within:border-emerald-500/50"
      >
        <button
          type="button"
          title="Attach file (UI preview)"
          aria-label="Attach file"
          className="mb-0.5 rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Message LangGraph AI..."
          disabled={disabled}
          className="max-h-44 flex-1 resize-none bg-transparent py-1.5 text-sm leading-relaxed text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100 dark:placeholder-zinc-500"
        />

        <button
          type="button"
          title="Voice input (UI preview)"
          aria-label="Voice input"
          className="mb-0.5 rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
        >
          <Mic className="h-4 w-4" />
        </button>

        {isGenerating ? (
          <button
            type="button"
            onClick={onStop}
            title="Stop generating"
            aria-label="Stop generating"
            className="mb-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!value.trim() || disabled}
            title="Send message"
            aria-label="Send message"
            className="mb-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-zinc-400 dark:text-zinc-500">
        Press Enter to send, Shift + Enter for a new line
      </p>
    </div>
  )
}
