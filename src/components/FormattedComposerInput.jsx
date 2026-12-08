import { useRef, useState } from 'react'
import { Bot, Music2, ChevronRight, Search } from 'lucide-react'

const SERVER_BOTS = [
  { id: 'nexora-music', name: 'Nexora Music', subtitle: 'Voice room music player', icon: 'music', commands: [
    { name: 'play', description: 'Add a direct audio URL to the voice-room queue', usage: '/play <audio URL>' },
    { name: 'pause', description: 'Pause the current track', usage: '/pause' },
    { name: 'resume', description: 'Resume the current track', usage: '/resume' },
    { name: 'skip', description: 'Skip to the next queued track', usage: '/skip' },
    { name: 'stop', description: 'Stop playback and clear the current track', usage: '/stop' },
    { name: 'queue', description: 'View the voice-room music queue', usage: '/queue' }
  ] },
  { id: 'nexora-bot', name: 'Nexora Bot', subtitle: 'Official Nexora assistant', icon: 'bot', commands: [
    { name: 'help', description: 'Show available Nexora Bot commands', usage: '/help' },
    { name: 'about', description: 'Learn about Nexora and its features', usage: '/about' }
  ] }
]

const FORMATS = [
  { key: 'bold', label: 'Bold', open: '**', close: '**', content: <strong>B</strong> },
  { key: 'italic', label: 'Italic', open: '*', close: '*', content: <em>I</em> },
  { key: 'underline', label: 'Underline', open: '__', close: '__', content: <u>U</u> },
  { key: 'strike', label: 'Strikethrough', open: '~~', close: '~~', content: <s>S</s> }
]

export default function FormattedComposerInput({ value, onValueChange, placeholder, maxLength, disabled = false, mentionMembers = [], enableSlashCommands = false, serverBots = null }) {
  const inputRef = useRef(null)
  const [selection, setSelection] = useState(null)
  const [mentionQuery, setMentionQuery] = useState(null)
  const [activeMentionIndex, setActiveMentionIndex] = useState(0)
  const [slashQuery, setSlashQuery] = useState(null)
  const [selectedBotId, setSelectedBotId] = useState('all')
  const [activeCommandIndex, setActiveCommandIndex] = useState(0)
  const mentionMatches = mentionQuery
    ? mentionMembers.filter(member => member?.id && ((member.display_name || '').toLowerCase().includes(mentionQuery.query.toLowerCase()) || String(member.user_tag || '').toLowerCase().includes(mentionQuery.query.toLowerCase()))).slice(0, 7)
    : []

  const commandBots = serverBots === null ? SERVER_BOTS : serverBots.map(bot => ({ id: bot.bot_key, name: bot.name, subtitle: bot.description, icon: bot.avatar_style === 'music' ? 'music' : 'bot', commands: Array.isArray(bot.commands) ? bot.commands : [] }))
  const visibleBots = selectedBotId === 'all' ? commandBots : commandBots.filter(bot => bot.id === selectedBotId)
  const visibleCommands = visibleBots.flatMap(bot => bot.commands.filter(command => !slashQuery || `${command.name} ${command.description}`.toLowerCase().includes(slashQuery.query.toLowerCase())).map(command => ({ ...command, bot })))

  function updateSlashQuery(input, cursor) {
    if (!enableSlashCommands) { setSlashQuery(null); return }
    const match = input.slice(0, cursor).match(/(^|\s)\/([^\s/]*)$/)
    if (!match) { setSlashQuery(null); setActiveCommandIndex(0); setSelectedBotId('all'); return }
    setSlashQuery({ start: cursor - match[0].length + match[1].length, end: cursor, query: match[2] })
    setActiveCommandIndex(0)
  }

  function selectSlashCommand(item) {
    if (!slashQuery || !item) return
    const before = value.slice(0, slashQuery.start)
    const after = value.slice(slashQuery.end)
    const insertion = `/${item.name} `
    const nextValue = before + insertion + after
    const cursor = before.length + insertion.length
    onValueChange(nextValue)
    setSlashQuery(null)
    setSelectedBotId('all')
    setActiveCommandIndex(0)
    requestAnimationFrame(() => {
      if (!inputRef.current) return
      inputRef.current.focus()
      inputRef.current.setSelectionRange(cursor, cursor)
    })
  }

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
    if (slashQuery && visibleCommands.length) {
      if (event.key === 'ArrowDown') { event.preventDefault(); setActiveCommandIndex(index => (index + 1) % visibleCommands.length); return }
      if (event.key === 'ArrowUp') { event.preventDefault(); setActiveCommandIndex(index => (index - 1 + visibleCommands.length) % visibleCommands.length); return }
      if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); selectSlashCommand(visibleCommands[activeCommandIndex] || visibleCommands[0]); return }
    }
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
      setSlashQuery(null)
    }
  }

  return <div className="nexora-formatted-composer-field nexora-mention-composer-field">
    {slashQuery && !disabled && <div className="nexora-slash-command-picker" role="dialog" aria-label="Server bot commands">
      <div className="nexora-slash-picker-sidebar">
        <div className="nexora-slash-picker-eyebrow">SERVER BOTS</div>
        <button type="button" className={selectedBotId === 'all' ? 'active' : ''} onMouseDown={event => event.preventDefault()} onClick={() => { setSelectedBotId('all'); setActiveCommandIndex(0) }}><span className="nexora-slash-bot-avatar all"><Bot size={17}/></span><span>All bots</span></button>
        {SERVER_BOTS.map(bot => <button type="button" key={bot.id} className={selectedBotId === bot.id ? 'active' : ''} onMouseDown={event => event.preventDefault()} onClick={() => { setSelectedBotId(bot.id); setActiveCommandIndex(0) }}><span className={`nexora-slash-bot-avatar ${bot.icon}`}>{bot.icon === 'music' ? <Music2 size={17}/> : <Bot size={17}/>}</span><span>{bot.name}</span></button>)}
      </div>
      <div className="nexora-slash-picker-main">
        <div className="nexora-slash-picker-heading"><div><strong>{selectedBotId === 'all' ? 'Frequently Used' : SERVER_BOTS.find(bot => bot.id === selectedBotId)?.name}</strong><small>{visibleCommands.length} available commands</small></div><span className="nexora-slash-search-icon"><Search size={16}/></span></div>
        <div className="nexora-slash-command-list">
          {visibleCommands.map((item, index) => <button type="button" key={`${item.bot.id}-${item.name}`} className={index === activeCommandIndex ? 'active' : ''} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveCommandIndex(index)} onClick={() => selectSlashCommand(item)}>
            <span className={`nexora-slash-command-avatar ${item.bot.icon}`}>{item.bot.icon === 'music' ? <Music2 size={17}/> : <Bot size={17}/>}</span>
            <span className="nexora-slash-command-copy"><strong>/{item.name} <small>· {item.bot.name}</small></strong><span>{item.description}</span></span>
            <ChevronRight size={15}/>
          </button>)}
          {!visibleCommands.length && <div className="nexora-slash-command-empty">No commands match “{slashQuery.query}”.</div>}
        </div>
        <div className="nexora-slash-picker-footer">↑ ↓ to navigate <span>Enter to select</span><span>Esc to close</span></div>
      </div>
    </div>}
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
      onChange={event => { onValueChange(event.target.value); setSelection(null); updateMentionQuery(event.target.value, event.target.selectionStart); updateSlashQuery(event.target.value, event.target.selectionStart) }}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onBlur={() => { setMentionQuery(null); setSlashQuery(null) }}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
      autoComplete="off"
    />
  </div>
}
