import React from 'react'

function inline(text, prefix) {
  const pattern = /(\*\*[^*]+\*\*|~~[^~]+~~|__[^_]+__|\*[^*]+\*|\x60[^\x60]+\x60|https?:\/\/[^\s<]+)/g
  return String(text).split(pattern).map((part, index) => {
    const key = prefix + '-' + index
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

export default function FormattedMessage({ content = '' }) {
  const fence = String.fromCharCode(96).repeat(3)
  const lines = String(content).split('\n')
  const blocks = []
  let paragraph = []
  let codeLines = []
  let inCode = false
  let flush = () => {
    if (!paragraph.length) return
    blocks.push(<p key={'p-' + blocks.length}>{paragraph.map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{inline(line, 'p-' + blocks.length + '-' + index)}</React.Fragment>)}</p>)
    paragraph = []
  }
  lines.forEach((line, index) => {
    if (line.startsWith(fence)) {
      if (inCode) {
        blocks.push(<pre key={'code-' + blocks.length}><code>{codeLines.join('\n')}</code></pre>)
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
      blocks.push(<blockquote key={'quote-' + index}>{inline(line.slice(2), 'quote-' + index)}</blockquote>)
    } else {
      paragraph.push(line)
    }
  })
  if (inCode) blocks.push(<pre key={'code-' + blocks.length}><code>{codeLines.join('\n')}</code></pre>)
  flush()
  return <div className="nexora-rendered-message">{blocks}</div>
}
