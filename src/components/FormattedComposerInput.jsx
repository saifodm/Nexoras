import { useRef, useState } from 'react'

const FORMATS = [
  { key: 'bold', label: 'Bold', open: '**', close: '**', content: <strong>B</strong> },
  { key: 'italic', label: 'Italic', open: '*', close: '*', content: <em>I</em> },
  { key: 'underline', label: 'Underline', open: '__', close: '__', content: <u>U</u> },
  { key: 'strike', label: 'Strikethrough', open: '~~', close: '~~', content: <s>S</s> }
]

export default function FormattedComposerInput({ value, onValueChange, placeholder, maxLength, disabled = false }) {
  const inputRef = useRef(null)
  const [selection, setSelection] = useState(null)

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

  return <div className="nexora-formatted-composer-field">
    {selection && !disabled && <div className="nexora-selection-format-popover" role="toolbar" aria-label="Format selected text">
      {FORMATS.map(format => <button key={format.key} type="button" title={format.label} aria-label={format.label} onMouseDown={event => event.preventDefault()} onClick={() => applyFormat(format)}>{format.content}</button>)}
    </div>}
    <input
      ref={inputRef}
      value={value}
      onChange={event => { onValueChange(event.target.value); setSelection(null) }}
      onDoubleClick={handleDoubleClick}
      onKeyDown={event => { if (event.key === 'Escape') setSelection(null) }}
      onBlur={() => { /* Keep the popover open while its buttons receive pointer input. */ }}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
    />
  </div>
}
