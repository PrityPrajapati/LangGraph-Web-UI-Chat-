import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Download,
  Eraser,
  GitBranch,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react'
import Sidebar from '../components/Sidebar'
import WelcomeScreen from '../components/WelcomeScreen'
import ChatMessage from '../components/ChatMessage'
import ChatInput from '../components/ChatInput'
import GraphModal from '../components/GraphModal'
import SettingsModal from '../components/SettingsModal'
import { useTheme } from '../context/ThemeContext'
import { useChat } from '../hooks/useChat'

export default function ChatPage() {
  const { theme, toggleTheme } = useTheme()
  const {
    conversations,
    searchQuery,
    setSearchQuery,
    activeThreadId,
    activeTitle,
    messages,
    isLoading,
    isStreaming,
    activeTool,
    error,
    setError,
    health,
    provider,
    model,
    updateProviderSettings,
    startNewChat,
    selectConversation,
    sendMessage,
    stopGeneration,
    regenerateLastResponse,
    removeConversation,
    clearActiveConversation,
    exportConversation,
    refreshHealth,
  } = useChat()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [graphOpen, setGraphOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const activeProvider = provider || health?.llm?.default_provider || 'gemini'
  const activeModel = model || health?.llm?.default_model || 'gemini-2.5-flash'
  const isProviderConfigured =
    health?.llm?.providers?.[activeProvider]?.configured ?? true

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return i
    }
    return -1
  })()

  return (
    <div className="flex h-screen w-full overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        conversations={conversations}
        activeThreadId={activeThreadId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={startNewChat}
        onSelectConversation={selectConversation}
        onDeleteConversation={removeConversation}
        onOpenSettings={() => setSettingsOpen(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-zinc-950">
        {/* Top Header */}
        <header className="flex items-center justify-between border-b border-zinc-200/70 bg-white/80 px-4 py-3 backdrop-blur-md dark:border-zinc-800/70 dark:bg-zinc-950/80">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="truncate text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              {activeThreadId ? activeTitle : 'New Chat'}
            </h2>
            <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100/80 px-2.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isProviderConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {activeModel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setGraphOpen(true)}
              title="View LangGraph Workflow"
              className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <GitBranch className="h-3.5 w-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Workflow</span>
            </button>

            {messages.length > 0 && (
              <>
                <button
                  onClick={exportConversation}
                  title="Export chat as Markdown"
                  className="rounded-xl p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={clearActiveConversation}
                  title="Clear conversation messages"
                  className="rounded-xl p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <Eraser className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded-xl p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Configuration / Backend Status Notice */}
        {health?.status === 'unreachable' && (
          <div className="border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
            Backend server is unreachable. Start the FastAPI backend to chat.
          </div>
        )}
        {health?.status === 'ok' && !isProviderConfigured && (
          <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300">
            <span>
              <strong>API Key Missing:</strong> Configure{' '}
              <code className="font-mono">
                {activeProvider === 'gemini' ? 'GOOGLE_API_KEY' : 'OPENAI_API_KEY'}
              </code>{' '}
              in <code className="font-mono">backend/.env</code>.
            </span>
            <button
              onClick={() => setSettingsOpen(true)}
              className="ml-3 shrink-0 font-medium underline underline-offset-2"
            >
              Settings
            </button>
          </div>
        )}

        {/* Messages or Welcome Screen */}
        <main className="flex flex-1 flex-col overflow-y-auto">
          {messages.length === 0 ? (
            <WelcomeScreen onSelectPrompt={(prompt) => sendMessage(prompt)} />
          ) : (
            <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
              {messages.map((msg, idx) => (
                <ChatMessage
                  key={msg.id || idx}
                  message={msg}
                  isLastAssistant={idx === lastAssistantIdx}
                  onRegenerate={regenerateLastResponse}
                  activeTool={activeTool}
                  isGenerating={isLoading || isStreaming}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Error Alert */}
        {error && (
          <div className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-3 px-4">
            <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                onClick={() => setError(null)}
                className="rounded p-0.5 hover:bg-red-500/20"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Chat Input */}
        <ChatInput
          onSend={(text) => sendMessage(text)}
          onStop={stopGeneration}
          isGenerating={isLoading || isStreaming}
          disabled={false}
        />
      </div>

      <GraphModal isOpen={graphOpen} onClose={() => setGraphOpen(false)} />
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        health={health}
        provider={provider}
        model={model}
        onUpdateProvider={updateProviderSettings}
        onRefreshHealth={refreshHealth}
      />
    </div>
  )
}
