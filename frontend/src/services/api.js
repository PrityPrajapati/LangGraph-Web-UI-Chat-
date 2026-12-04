import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || ''

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export async function fetchHealth() {
  const { data } = await api.get('/api/health')
  return data
}

export async function fetchGraphTopology() {
  const { data } = await api.get('/api/graph')
  return data
}

export async function fetchConversations(search = '') {
  const params = search.trim() ? { search: search.trim() } : {}
  const { data } = await api.get('/api/conversations', { params })
  return data
}

export async function fetchConversation(threadId) {
  const { data } = await api.get(`/api/conversations/${threadId}`)
  return data
}

export async function deleteConversation(threadId) {
  const { data } = await api.delete(`/api/conversations/${threadId}`)
  return data
}

export async function clearConversation(threadId) {
  const { data } = await api.post(`/api/conversations/${threadId}/clear`)
  return data
}

export async function renameConversation(threadId, title) {
  const { data } = await api.patch(`/api/conversations/${threadId}`, { title })
  return data
}

export async function sendChatMessage(payload) {
  const { data } = await api.post('/api/chat', payload)
  return data
}

/**
 * Stream chat responses token-by-token via Server-Sent Events (SSE).
 */
export async function streamChatMessage(
  payload,
  { onMetadata, onToken, onToolStart, onToolEnd, onDone, onError, signal }
) {
  const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`
    try {
      const errJson = await response.json()
      if (errJson.detail) detail = errJson.detail
    } catch {
      // ignore parse error
    }
    throw new Error(detail)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() || ''

    for (const part of parts) {
      if (!part.trim()) continue
      const lines = part.split('\n')
      let eventType = 'message'
      let dataStr = ''

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim()
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim()
        }
      }

      if (!dataStr) continue
      let parsed
      try {
        parsed = JSON.parse(dataStr)
      } catch {
        continue
      }

      if (eventType === 'metadata') {
        onMetadata?.(parsed)
      } else if (eventType === 'token') {
        onToken?.(parsed.content || '')
      } else if (eventType === 'tool_start') {
        onToolStart?.(parsed.tool)
      } else if (eventType === 'tool_end') {
        onToolEnd?.(parsed.tool)
      } else if (eventType === 'done') {
        onDone?.(parsed)
      } else if (eventType === 'error') {
        onError?.(parsed.detail || 'An unknown error occurred')
      }
    }
  }
}

export default api
