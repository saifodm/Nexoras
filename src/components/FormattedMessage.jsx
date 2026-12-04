import React from 'react'

function inline(text, prefix, members = [], onMentionClick, onMentionContextMenu, onInviteClick, customEmojis = []) {
  const pattern = /(<:nexora:[0-9a-f-]+:>|<@[^>]+>|nexora:\/\/invite\/[a-f0-9]{32}|\*\*[^*]+\*\*|~~[^~]+~~|__[^_]+__|\*[^*]+\*|\x60[^\x60]+\x60|https?:\/\/[^\s<]+)/g
  return String(text).split(pattern).map((part, index) => {
    const key = prefix + '-' + index
    const customEmojiMatch = part.match(/^<:nexora:([0-9a-f-]+):>$/i)
    if (customEmojiMatch) {
      const emoji = customEmojis.find(item => item.id === customEmojiMatch[1])
      return emoji ? <img className="nexora-inline-custom-emoji" key={key} src={emoji.image_url} alt={`:${emoji.name}:`} title={`:${emoji.name}:`} loading="lazy"/> : part
    }
    if (/^nexora:\/\/invite\/[a-f0-9]{32}$/i.test(part)) {
      const code = part.slice('nexora://invite/'.length)
      return <button type='button' className='nexora-message-invite-link' key={key} onClick={() => onInviteClick?.(code)}>Join server</button>
    }
    if (part.startsWith('<@') && part.endsWith('>')) {
      const memberId = part.slice(2, -1)
      const member = members.find(item => item.id === memberId)
      if (!member) return <span className="nexora-message-mention" key={key}>@Unknown member</span>
      return <button
        type="button"
        className="nexora-message-mention nexora-message-mention-interactive"
        key={key}
        title={`View ${member.display_name || 'member'}'s profile`}
        aria-label={`View ${member.display_name || 'member'}'s profile`}
        onClick={event => { event.stopPropagation(); onMentionClick?.(member, event) }}
        onContextMenu={event => { event.stopPropagation(); onMentionContextMenu?.(member, event) }}
      >@{member.display_name || 'Unknown member'}</button>
    }
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (part.startsWith('~~') && part.endsWith('~~')) return <del key={key}>{part.slice(2, -2)}</del>
    if (part.startsWith('__') && part.endsWith('__')) return <u key={key}>{part.slice(2, -2)}</u>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>
    if (part.charAt(0) === String.fromCharCode(96) && part.endsWith(String.fromCharCode(96))) return <code key={key}>{part.slice(1, -1)}</code>
    if (/^https?:\/\//i.test(part)) {
      try {
        const url = new URL(part)
        if (url.protocol === 'http:' || url.protocol === 'https:') return <a key={key} href={url.href} target="_blank" rel="noopener noreferrer">{part}</a>
      } catch {}
    }
    return part
  })
}

function highlightCodeLine(line, lineIndex) {
  const pattern = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*|#.*|\b(?:const|let|var|function|return|if|else|for|while|class|import|from|export|async|await|new|true|false|null|undefined|def|print|public|private|static|void|int|string|boolean|try|catch|throw|extends|this)\b|\b\d+(?:\.\d+)?\b)/g
  return String(line).split(pattern).map((token, index) => {
    if (!token) return null
    let className = ''
    if (/^("|')/.test(token)) className = 'nexora-code-string'
    else if (/^(\/\/|#)/.test(token)) className = 'nexora-code-comment'
    else if (/^(const|let|var|function|return|if|else|for|while|class|import|from|export|async|await|new|true|false|null|undefined|def|print|public|private|static|void|int|string|boolean|try|catch|throw|extends|this)$/.test(token)) className = 'nexora-code-keyword'
    else if (/^\d/.test(token)) className = 'nexora-code-number'
    return className ? <span className={className} key={lineIndex + '-' + index}>{token}</span> : token
  })
}

export default function FormattedMessage({ content = '', members = [], customEmojis = [], onMentionClick, onMentionContextMenu, onInviteClick }) {
  const fence = String.fromCharCode(96).repeat(3)
  const lines = String(content).split('\n')
  const blocks = []
  let paragraph = []
  let codeLines = []
  let inCode = false
  let flush = () => {
    if (!paragraph.length) return
    blocks.push(<p key={'p-' + blocks.length}>{paragraph.map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{inline(line, 'p-' + blocks.length + '-' + index, members, onMentionClick, onMentionContextMenu, onInviteClick, customEmojis)}</React.Fragment>)}</p>)
    paragraph = []
  }
  lines.forEach((line, index) => {
    if (line.startsWith(fence)) {
      if (inCode) {
        blocks.push(<pre key={'code-' + blocks.length}><code>{codeLines.map((line, lineIndex) => <span className="nexora-code-line" key={lineIndex}>{highlightCodeLine(line, lineIndex)}{lineIndex < codeLines.length - 1 ? '\n' : ''}</span>)}</code></pre>)
        codeLines = []
        inCode = false
      } else {
        flush()
        inCode = true
      }
    } else if (inCode) {
      codeLines.push(line)
    } else if (!line.trim()) {
      flush()
    } else if (line.startsWith('> ')) {
      flush()
      blocks.push(<blockquote key={'quote-' + index}>{inline(line.slice(2), 'quote-' + index, members, onMentionClick, onMentionContextMenu, onInviteClick, customEmojis)}</blockquote>)
    } else {
      paragraph.push(line)
    }
  })
  if (inCode) blocks.push(<pre key={'code-' + blocks.length}><code>{codeLines.map((line, lineIndex) => <span className="nexora-code-line" key={lineIndex}>{highlightCodeLine(line, lineIndex)}{lineIndex < codeLines.length - 1 ? '\n' : ''}</span>)}</code></pre>)
  flush()
  return <>{blocks}</>
}
