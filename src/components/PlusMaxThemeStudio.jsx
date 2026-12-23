import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, FolderOpen, Plus, RotateCcw, Save, Sparkles, Trash2 } from 'lucide-react'
import './PlusMaxThemeStudio.css'

const DEFAULT_THEME = { name: 'My custom theme', accent: '#8b7cff', background: '#171824', motion: 'none', motionSpeed: 'normal' }
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

function normalizeTheme(value) {
  if (!value || typeof value !== 'object') return null
  const accent = String(value.accent || '')
  const background = String(value.background || '')
  const name = String(value.name || 'Imported theme').trim().slice(0, 32)
  if (!HEX_COLOR.test(accent) || !HEX_COLOR.test(background)) return null
  return { id: typeof value.id === 'string' ? value.id : '', name: name || 'Imported theme', accent: accent.toLowerCase(), background: background.toLowerCase(), motion: ['none', 'aurora', 'pulse', 'gradient'].includes(value.motion) ? value.motion : 'none', motionSpeed: ['slow', 'normal', 'fast'].includes(value.motionSpeed) ? value.motionSpeed : 'normal' }
}

export default function PlusMaxThemeStudio({ userId, appearanceSettings, updateAppearance, onNotice }) {
  const storageKey = `nexora-plusmax-theme-studio:${userId || 'local'}`
  const [draft, setDraft] = useState(() => ({ ...DEFAULT_THEME, accent: appearanceSettings?.accent || DEFAULT_THEME.accent, background: appearanceSettings?.background || DEFAULT_THEME.background, motion: appearanceSettings?.motion || DEFAULT_THEME.motion, motionSpeed: appearanceSettings?.motionSpeed || DEFAULT_THEME.motionSpeed }))
  const [savedThemes, setSavedThemes] = useState([])
  const [storageReady, setStorageReady] = useState(false)
  const [themeName, setThemeName] = useState(DEFAULT_THEME.name)
  const [importError, setImportError] = useState('')
  const importRef = useRef(null)

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]')
      setSavedThemes(Array.isArray(parsed) ? parsed.map(normalizeTheme).filter(Boolean).slice(0, 30) : [])
    } catch {
      setSavedThemes([])
    } finally {
      setStorageReady(true)
    }
  }, [storageKey])

  useEffect(() => {
    if (!storageReady) return
    try { localStorage.setItem(storageKey, JSON.stringify(savedThemes)) } catch {}
  }, [savedThemes, storageKey, storageReady])

  useEffect(() => {
    setDraft(current => ({ ...current, accent: appearanceSettings?.accent || current.accent, background: appearanceSettings?.background || current.background, motion: appearanceSettings?.motion || current.motion, motionSpeed: appearanceSettings?.motionSpeed || current.motionSpeed }))
  }, [appearanceSettings?.accent, appearanceSettings?.background, appearanceSettings?.motion, appearanceSettings?.motionSpeed])

  const previewStyle = useMemo(() => ({
    '--studio-bg': draft.background,
    '--studio-accent': draft.accent,
    '--studio-motion-duration': draft.motionSpeed === 'fast' ? '5s' : draft.motionSpeed === 'slow' ? '18s' : '10s',
    '--studio-motion': draft.motion
  }), [draft.background, draft.accent])

  function applyTheme(theme = draft) {
    updateAppearance('accent', theme.accent)
    updateAppearance('background', theme.background)
    updateAppearance('theme', 'custom')
    updateAppearance('motion', theme.motion || 'none')
    updateAppearance('motionSpeed', theme.motionSpeed || 'normal')
    onNotice?.(`${theme.name || 'Custom theme'} applied.`)
  }

  function saveTheme() {
    const normalized = normalizeTheme({ ...draft, name: themeName })
    if (!normalized) return onNotice?.('Choose valid six-digit hex colors before saving.')
    if (savedThemes.length >= 30) return onNotice?.('Theme Studio can store up to 30 saved themes.')
    const entry = { ...normalized, id: `theme-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }
    setSavedThemes(current => [entry, ...current])
    setThemeName('My custom theme')
    onNotice?.('Theme saved to this device.')
  }

  function duplicateTheme(theme) {
    if (savedThemes.length >= 30) return onNotice?.('Theme Studio can store up to 30 saved themes.')
    setSavedThemes(current => [{ ...theme, id: `theme-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: `${theme.name} copy`.slice(0, 32) }, ...current])
    onNotice?.('Theme duplicated.')
  }

  function exportTheme(theme) {
    const payload = JSON.stringify({ app: 'Nexora', format: 1, theme: { name: theme.name, accent: theme.accent, background: theme.background, motion: theme.motion || 'none', motionSpeed: theme.motionSpeed || 'normal' } }, null, 2)
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `nexora-theme-${theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'custom'}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  async function importTheme(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setImportError('')
    if (!file) return
    try {
      if (file.size > 32 * 1024) throw new Error('Theme files must be 32 KB or smaller.')
      const parsed = JSON.parse(await file.text())
      const imported = normalizeTheme(parsed.theme || parsed)
      if (!imported) throw new Error('This file does not contain a valid Nexora theme.')
      setDraft(current => ({ ...current, ...imported }))
      setThemeName(imported.name)
      onNotice?.('Theme imported into the editor. Save it to keep a copy.')
    } catch (error) {
      setImportError(error.message || 'Could not import this theme.')
    }
  }

  return <section className="nexora-audio-card nexora-plusmax-theme-studio">
    <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Sparkles size={19}/></span><div><h2>Plus Max Theme Studio <span className="nexora-appearance-plusmax-tag">PLUS MAX</span></h2><p>Create, preview, save and exchange your own Nexora color themes.</p></div></div>
    <div className="nexora-theme-studio-layout">
      <div className="nexora-theme-studio-editor">
        <label className="nexora-theme-studio-field">THEME NAME<input value={themeName} maxLength={32} onChange={event => setThemeName(event.target.value)} placeholder="Name your theme"/></label>
        <label className="nexora-theme-studio-field">ACCENT COLOR<div className="nexora-theme-studio-color"><input type="color" value={draft.accent} onChange={event => setDraft(current => ({ ...current, accent: event.target.value }))}/><code>{draft.accent.toUpperCase()}</code></div></label>
        <label className="nexora-theme-studio-field">APP BACKGROUND<div className="nexora-theme-studio-color"><input type="color" value={draft.background} onChange={event => setDraft(current => ({ ...current, background: event.target.value }))}/><code>{draft.background.toUpperCase()}</code></div></label>
        <label className="nexora-theme-studio-field">BACKGROUND ANIMATION<select value={draft.motion} onChange={event => setDraft(current => ({ ...current, motion: event.target.value }))}><option value="none">Off</option><option value="aurora">Aurora</option><option value="gradient">Flowing gradient</option><option value="pulse">Soft pulse</option></select></label>
        <label className="nexora-theme-studio-field">ANIMATION SPEED<select value={draft.motionSpeed} onChange={event => setDraft(current => ({ ...current, motionSpeed: event.target.value }))}><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>
        <div className="nexora-theme-studio-actions">
          <button type="button" onClick={() => applyTheme()}><Check size={15}/> Apply</button>
          <button type="button" onClick={saveTheme}><Save size={15}/> Save theme</button>
          <button type="button" className="secondary" onClick={() => { setDraft({ ...DEFAULT_THEME }); setThemeName(DEFAULT_THEME.name) }}><RotateCcw size={15}/> Reset editor</button>
        </div>
      </div>
      <div className="nexora-theme-studio-preview-wrap">
        <span className="nexora-theme-studio-eyebrow">LIVE PREVIEW</span>
        <div className={`nexora-theme-studio-preview motion-${draft.motion}`} style={previewStyle}>
          <div className="nexora-theme-studio-preview-rail"><i/><i/><i/></div>
          <div className="nexora-theme-studio-preview-main"><div className="nexora-theme-studio-preview-heading"><b>Nexora</b><span>PREVIEW</span></div><div className="nexora-theme-studio-preview-channel"><i/> general</div><div className="nexora-theme-studio-preview-message"><i/> Your communities, your style.</div><div className="nexora-theme-studio-preview-button">Accent preview</div></div>
        </div>
      </div>
    </div>
    <div className="nexora-theme-studio-library-heading"><div><strong>Saved themes</strong><small>{savedThemes.length} / 30 · stored on this device</small></div><div><button type="button" onClick={() => importRef.current?.click()}><FolderOpen size={14}/> Import</button><input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importTheme}/></div></div>
    {importError && <p className="nexora-theme-studio-error" role="alert">{importError}</p>}
    <div className="nexora-theme-studio-saved-list">
      {savedThemes.map(theme => <article className="nexora-theme-studio-saved" key={theme.id}>
        <div className="nexora-theme-studio-saved-swatches"><i style={{ background: theme.background }}/><i style={{ background: theme.accent }}/></div>
        <div className="nexora-theme-studio-saved-info"><strong>{theme.name}</strong><small>{theme.background.toUpperCase()} · {theme.accent.toUpperCase()} · {(theme.motion || "none").toUpperCase()}</small></div>
        <button type="button" title="Apply theme" aria-label={`Apply ${theme.name}`} onClick={() => { setDraft(current => ({ ...current, ...theme })); applyTheme(theme) }}><Check size={15}/></button>
        <button type="button" title="Duplicate theme" aria-label={`Duplicate ${theme.name}`} onClick={() => duplicateTheme(theme)}><Copy size={15}/></button>
        <button type="button" title="Export theme" aria-label={`Export ${theme.name}`} onClick={() => exportTheme(theme)}><Download size={15}/></button>
        <button type="button" title="Delete theme" aria-label={`Delete ${theme.name}`} className="is-danger" onClick={() => setSavedThemes(current => current.filter(item => item.id !== theme.id))}><Trash2 size={15}/></button>
      </article>)}
      {!savedThemes.length && <div className="nexora-theme-studio-empty"><Plus size={17}/> Save your first theme to build a personal collection.</div>}
    </div>
    <p className="nexora-theme-studio-note">Saved themes are private to this device and account profile. Export a JSON preset to back it up or share it. Importing never changes your theme until you select Apply.</p>
  </section>
}
