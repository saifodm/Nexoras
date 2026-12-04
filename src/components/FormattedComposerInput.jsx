import { useRef, useState } from 'react'

const FORMATS = [
  { key: 'bold', label: 'Bold', open: '**', close: '**', content: <strong>B</strong> },
  { key: 'italic', label: 'Italic', open: '*', close: '*', content: <em>I</em> },
  { key: 'underline', label: 'Underline', open: '__', close: '__', content: <u>U</u> },
  { key: 'strike', label: 'Strikethrough', open: '~~', close: '~~', content: <s>S</s> }
]

export default function FormattedComposerInput({ value, onValueChange, placeholder, maxLength, disabled = false, mentionMembers = [] }) {
  const inputRef = useRef(null)
  const [selection, setSelection] = useState(null)
  const [mentionQuery, setMentionQuery] = useState(null)
  const [activeMentionIndex, setActiveMentionIndex] = useState(0)
  const mentionMatches = mentionQuery
    ? mentionMembers.filter(member => member?.id && ((member.display_name || '').toLowerCase().includes(mentionQuery.query.toLowerCase()) || String(member.user_tag || '').toLowerCase().includes(mentionQuery.query.toLowerCase()))).slice(0, 7)
    : []

  function updateMentionQuery(input, cursor) {
    const match = input.slice(0, cursor).match(/(^|\s)@([^\s@]*)$/)
    if (!match) {
      setMentionQuery(null)
      setActiveMentionIndex(0)
      return
    }
    setMentionQuery({ start: cursor - match[0].length + match[1].length, end: cursor, query: match[2] })
    setActiveMentionIndex(0)
  }

  function handleDoubleClick(event) {
    const input = event.currentTarget
    const start = input.selectionStart
    const end = input.selectionEnd
    if (start === end) return
    setSelection({ start, end })
  }

  function applyFormat(format) {
    const input = inputRef.current
    if (!input || !selection) return
    const { start, end } = selection
    const selectedText = value.slice(start, end)
    if (!selectedText) return
    const nextValue = value.slice(0, start) + format.open + selectedText + format.close + value.slice(end)
    onValueChange(nextValue)
    setSelection(null)
    requestAnimationFrame(() => {
      if (!inputRef.current) return
      inputRef.current.focus()
      inputRef.current.setSelectionRange(start + format.open.length, start + format.open.length + selectedText.length)
    })
  }

  function insertMention(member) {
    if (!mentionQuery || !member?.id) return
    const input = inputRef.current
    const before = value.slice(0, mentionQuery.start)
    const after = value.slice(mentionQuery.end)
    const insertion = '<@' + member.id + '> '
    const nextValue = before + insertion + after
    const cursor = before.length + insertion.length
    onValueChange(nextValue)
    setMentionQuery(null)
    setActiveMentionIndex(0)
    requestAnimationFrame(() => {
      if (!inputRef.current) return
      inputRef.current.focus()
      inputRef.current.setSelectionRange(cursor, cursor)
    })
  }

  function handleKeyDown(event) {
    if (mentionQuery && mentionMatches.length) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveMentionIndex(index => (index + 1) % mentionMatches.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveMentionIndex(index => (index - 1 + mentionMatches.length) % mentionMatches.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        insertMention(mentionMatches[activeMentionIndex] || mentionMatches[0])
        return
      }
    }
    if (event.key === 'Escape') {
      setSelection(null)
      setMentionQuery(null)
    }
  }

  return <div className="nexora-formatted-composer-field nexora-mention-composer-field">
    {selection && !disabled && <div className="nexora-selection-format-popover" role="toolbar" aria-label="Format selected text">
      {FORMATS.map(format => <button key={format.key} type="button" title={format.label} aria-label={format.label} onMouseDown={event => event.preventDefault()} onClick={() => applyFormat(format)}>{format.content}</button>)}
    </div>}
    {mentionQuery && !disabled && mentionMembers.length > 0 && <div className="nexora-mention-suggestions" role="listbox" aria-label="Mention a server member">
      {mentionMatches.map((member, index) => <button key={member.id} type="button" role="option" aria-selected={index === activeMentionIndex} className={index === activeMentionIndex ? 'active' : ''} onMouseDown={event => event.preventDefault()} onClick={() => insertMention(member)}>
        {member.avatar_url ? <img src={member.avatar_url} alt="" /> : <span className="nexora-mention-avatar-fallback">{(member.display_name || 'N').trim().slice(0, 1).toUpperCase()}</span>}
        <span className="nexora-mention-member-copy"><strong>{member.display_name || 'Nexora member'}</strong><small>{member.user_tag ? '#' + member.user_tag : 'Server member'}</small></span>
      </button>)}
      {!mentionMatches.length && <div className="nexora-mention-no-results">No matching server members</div>}
    </div>}
    <input
      ref={inputRef}
      value={value}
      onChange={event => { onValueChange(event.target.value); setSelection(null); updateMentionQuery(event.target.value, event.target.selectionStart) }}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onBlur={() => { setMentionQuery(null) }}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
      autoComplete="off"
    />
  </div>
}
