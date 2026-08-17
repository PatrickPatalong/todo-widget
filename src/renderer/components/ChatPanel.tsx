import React, { useState, useRef, useCallback, useImperativeHandle, forwardRef } from 'react'
import type { ParseResult } from '../../shared/types'

interface Props {
  onResult: (data: ParseResult) => void
}

export interface ChatPanelHandle {
  focus: () => void
}

const ChatPanel = forwardRef<ChatPanelHandle, Props>(({ onResult }, ref) => {
  const [input, setInput]       = useState('')
  const [status, setStatus]     = useState('')
  const [response, setResponse] = useState('')
  const [loading, setLoading]   = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }))

  const send = useCallback(async () => {
    const msg = input.trim()
    if (!msg || loading) return
    setLoading(true)
    setStatus('Verarbeite...')
    setResponse('')
    try {
      const result = await window.api.sendClaude(msg)
      setResponse(result.message ?? '')
      setStatus('')
      setInput('')
      onResult(result.data)
    } catch (err) {
      setStatus(`Fehler: ${err}`)
    } finally {
      setLoading(false)
    }
  }, [input, loading, onResult])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') send()
  }

  return (
    <div className="chat-panel">
      <div className="chat-input-row">
        <input
          ref={inputRef}
          className="chat-input"
          placeholder='z.B. "subtask 240 Test" oder Frage stellen...'
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          readOnly={loading}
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
})

export default ChatPanel
