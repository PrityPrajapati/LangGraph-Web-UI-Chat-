import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clearConversation,
  deleteConversation,
  fetchConversation,
  fetchConversations,
  fetchHealth,
  streamChatMessage,
} from '../services/api'

export function useChat() {
  const [conversations, setConversations] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeThreadId, setActiveThreadId] = useState(null)
  const [activeTitle, setActiveTitle] = useState('New Chat')
  const [messages, setMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [activeTool, setActiveTool] = useState(null)
  const [error, setError] = useState(null)
  const [health, setHealth] = useState(null)
  const [provider, setProvider] = useState(() => localStorage.getItem('lg_provider') || '')
  const [model, setModel] = useState(() => localStorage.getItem('lg_model') || '')

  const abortControllerRef = useRef(null)

  const loadHealth = useCallback(async () => {
    try {
      const data = await fetchHealth()
      setHealth(data)
      if (!localStorage.getItem('lg_provider') && data?.llm?.default_provider) {
        setProvider(data.llm.default_provider)
      }
      if (!localStorage.getItem('lg_model') && data?.llm?.default_model) {
        setModel(data.llm.default_model)
      }
    } catch {
      setHealth({ status: 'unreachable', llm: { active_configured: false } })
    }
  }, [])

  const loadConversations = useCallback(async (search = '') => {
    try {
      const list = await fetchConversations(search)
      setConversations(list)
    } catch {
      // ignore initial load error if backend is still starting
    }
  }, [])

  useEffect(() => {
    loadHealth()
  }, [loadHealth])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations(searchQuery)
    }, 180)
    return () => clearTimeout(timer)
  }, [searchQuery, loadConversations])

  const updateProviderSettings = useCallback((newProvider, newModel) => {
    setProvider(newProvider)
    setModel(newModel)
    if (newProvider) {
      localStorage.setItem('lg_provider', newProvider)
    } else {
      localStorage.removeItem('lg_provider')
    }
    if (newModel) {
      localStorage.setItem('lg_model', newModel)
    } else {
      localStorage.removeItem('lg_model')
    }
  }, [])

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsLoading(false)
    setIsStreaming(false)
    setActiveTool(null)
  }, [])

  const startNewChat = useCallback(() => {
    stopGeneration()
    setActiveThreadId(null)
    setActiveTitle('New Chat')
    setMessages([])
    setError(null)
  }, [stopGeneration])

  const selectConversation = useCallback(
    async (threadId) => {
      if (!threadId || threadId === activeThreadId) return
      stopGeneration()
      setError(null)
      try {
        const conv = await fetchConversation(threadId)
        setActiveThreadId(conv.thread_id)
        setActiveTitle(conv.title)
        setMessages(conv.messages || [])
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to load conversation.')
      }
    },
    [activeThreadId, stopGeneration]
  )

  const sendMessage = useCallback(
    async (text, options = { regenerate: false }) => {
      const trimmed = (text || '').trim()
      if (!trimmed && !options.regenerate) return
      if (isLoading || isStreaming) return

      setError(null)
      setIsLoading(true)
      setActiveTool(null)

      const nowIso = new Date().toISOString()
      const tempAssistantId = `temp-ai-${Date.now()}`

      if (options.regenerate) {
        setMessages((prev) => {
          const next = [...prev]
          if (next.length > 0 && next[next.length - 1].role === 'assistant') {
            next.pop()
          }
          return [
            ...next,
            {
              id: tempAssistantId,
              role: 'assistant',
              content: '',
              timestamp: nowIso,
              streaming: true,
            },
          ]
        })
      } else {
        const tempUserMsg = {
          id: `temp-user-${Date.now()}`,
          role: 'user',
          content: trimmed,
          timestamp: nowIso,
        }
        const tempAssistantMsg = {
          id: tempAssistantId,
          role: 'assistant',
          content: '',
          timestamp: nowIso,
          streaming: true,
        }
        setMessages((prev) => [...prev, tempUserMsg, tempAssistantMsg])
      }

      const controller = new AbortController()
      abortControllerRef.current = controller

      let resolvedThreadId = activeThreadId

      try {
        await streamChatMessage(
          {
            message: trimmed || 'Regenerate',
            thread_id: activeThreadId,
            provider: provider || undefined,
            model: model || undefined,
            regenerate: Boolean(options.regenerate),
          },
          {
            signal: controller.signal,
            onMetadata: (meta) => {
              if (meta.thread_id) {
                resolvedThreadId = meta.thread_id
                setActiveThreadId(meta.thread_id)
              }
              if (meta.title) {
                setActiveTitle(meta.title)
              }
            },
            onToken: (chunk) => {
              setIsLoading(false)
              setIsStreaming(true)
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? { ...m, content: (m.content || '') + chunk }
                    : m
                )
              )
            },
            onToolStart: (toolName) => {
              setActiveTool(toolName)
            },
            onToolEnd: () => {
              setActiveTool(null)
            },
            onDone: (doneData) => {
              setIsLoading(false)
              setIsStreaming(false)
              setActiveTool(null)
              if (doneData.thread_id) {
                resolvedThreadId = doneData.thread_id
                setActiveThreadId(doneData.thread_id)
              }
              if (doneData.title) {
                setActiveTitle(doneData.title)
              }
              if (doneData.message) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === tempAssistantId ? { ...doneData.message, streaming: false } : m
                  )
                )
              }
              loadConversations(searchQuery)
            },
            onError: (detail) => {
              setIsLoading(false)
              setIsStreaming(false)
              setActiveTool(null)
              setError(detail)
              setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId))
            },
          }
        )
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Failed to connect to the backend.')
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId))
        }
      } finally {
        setIsLoading(false)
        setIsStreaming(false)
        setActiveTool(null)
        abortControllerRef.current = null
        if (resolvedThreadId) {
          loadConversations(searchQuery)
        }
      }
    },
    [activeThreadId, isLoading, isStreaming, model, provider, searchQuery, loadConversations]
  )

  const regenerateLastResponse = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')
    if (!lastUser) return
    sendMessage(lastUser.content, { regenerate: true })
  }, [messages, sendMessage])

  const removeConversation = useCallback(
    async (threadId) => {
      try {
        await deleteConversation(threadId)
        setConversations((prev) => prev.filter((c) => c.thread_id !== threadId))
        if (threadId === activeThreadId) {
          startNewChat()
        }
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to delete conversation.')
      }
    },
    [activeThreadId, startNewChat]
  )

  const clearActiveConversation = useCallback(async () => {
    if (!activeThreadId) return
    try {
      await clearConversation(activeThreadId)
      setMessages([])
      loadConversations(searchQuery)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to clear conversation.')
    }
  }, [activeThreadId, loadConversations, searchQuery])

  const exportConversation = useCallback(() => {
    if (!messages.length) return
    const lines = [
      `# ${activeTitle || 'LangGraph AI Chat'}`,
      `Exported: ${new Date().toLocaleString()}`,
      '',
      ...messages.map((m) => {
        const speaker = m.role === 'user' ? 'User' : 'LangGraph AI'
        const time = m.timestamp ? new Date(m.timestamp).toLocaleString() : ''
        return `### ${speaker} (${time})\n\n${m.content}\n`
      }),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(activeTitle || 'chat').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase()}.md`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [activeTitle, messages])

  return {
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
    refreshHealth: loadHealth,
  }
}
