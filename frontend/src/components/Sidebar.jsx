import {
  Bot,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react'

export default function Sidebar({
  conversations,
  activeThreadId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenSettings,
  isOpen,
  onClose,
}) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-zinc-200/80 bg-zinc-50/95 transition-transform duration-200 dark:border-zinc-800/80 dark:bg-zinc-900/95 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header / Logo */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                LangGraph AI
              </span>
              <span className="block text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                Stateful Assistant
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="px-3 pb-3">
          <button
            onClick={() => {
              onNewChat()
              onClose?.()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Search Conversations */}
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats..."
              className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-8 text-xs text-zinc-800 placeholder-zinc-400 outline-none transition-colors focus:border-emerald-500/70 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-200 dark:placeholder-zinc-500 dark:focus:border-emerald-500/60"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto px-2.5">
          <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Recent
          </div>

          {conversations.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
              {searchQuery ? 'No matching conversations' : 'Your chats will appear here'}
            </div>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.thread_id === activeThreadId
                return (
                  <li key={conv.thread_id} className="group relative">
                    <button
                      onClick={() => {
                        onSelectConversation(conv.thread_id)
                        onClose?.()
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 pr-8 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-zinc-200/80 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                          : 'text-zinc-600 hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-200'
                      }`}
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-emerald-500' : 'opacity-60'
                        }`}
                      />
                      <span className="truncate">{conv.title || 'New Chat'}</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteConversation(conv.thread_id)
                      }}
                      title="Delete conversation"
                      aria-label={`Delete ${conv.title}`}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 opacity-0 transition-opacity hover:bg-red-500/10 hover:text-red-500 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* User Profile & Settings */}
        <div className="border-t border-zinc-200/80 p-3 dark:border-zinc-800/80">
          <div className="flex items-center justify-between gap-2 rounded-xl px-1.5 py-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  Developer
                </p>
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  Local Workspace
                </p>
              </div>
            </div>

            <button
              onClick={onOpenSettings}
              className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="Settings"
              aria-label="Open settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
