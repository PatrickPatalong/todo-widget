import React, { useState, useRef, useCallback } from 'react'

interface Props {
  onRefresh: () => void
}

export default function ChatPanel({ onRefresh }: Props) {
  const [input, setInput]     = useState('')
  const [status, setStatus]   = useState('')
  const [response, setResponse] = useState('')
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const send = useCallback(async () => {
    const msg = input.trim()
    if (!msg || loading) return
    setLoading(true)
    setStatus('Denkt nach...')
    setResponse('')
    try {
      const result = await window.api.sendClaude(msg)
      setResponse(result)
      setStatus('')
      setInput('')
      onRefresh()
    } catch (err) {
      setStatus(`Fehler: ${err}`)
    } finally {
      setLoading(false)
    }
  }, [input, loading, onRefresh])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') send()
  }

  return (
    <div className="chat-panel">
      <div className="chat-input-row">
        <input
          ref={inputRef}
          className="chat-input"
          placeholder="Frag den Secretary..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button className="btn-send" onClick={send} disabled={loading}>
          {loading ? '...' : 'Send'}
        </button>
      </div>
      {status && <div className="chat-status">{status}</div>}
      {response && (
        <div className="chat-response">{response}</div>
      )}
    </div>
  )
}
