import React from 'react'
import { Check, Crown, Lock, Palette, Sparkles } from 'lucide-react'

const MARKETPLACE_THEMES = [
  { id: 'nebula', name: 'Nebula', tier: 'plus', accent: '#9b8cff', background: '#171426', surface: '#28213b', description: 'A deep violet space-inspired palette.' },
  { id: 'arctic', name: 'Arctic', tier: 'plus', accent: '#70c8ff', background: '#101c29', surface: '#1b3042', description: 'Cool blue tones with crisp contrast.' },
  { id: 'ember', name: 'Ember', tier: 'plus', accent: '#ff986b', background: '#241714', surface: '#3a251f', description: 'Warm amber highlights and dark surfaces.' },
  { id: 'forest', name: 'Forest', tier: 'plus', accent: '#65d6a0', background: '#10221c', surface: '#1b352b', description: 'A calm green palette for long sessions.' },
  { id: 'sakura', name: 'Sakura', tier: 'plus_max', accent: '#ff91c8', background: '#281824', surface: '#40243a', description: 'Soft pink accents with a rich plum base.' },
  { id: 'solar', name: 'Solar', tier: 'plus_max', accent: '#ffd166', background: '#272113', surface: '#40351c', description: 'Golden highlights inspired by sunset.' },
  { id: 'abyss', name: 'Abyss', tier: 'plus_max', accent: '#58e1d4', background: '#0c2024', surface: '#16343a', description: 'A high-contrast deep ocean palette.' },
  { id: 'royal', name: 'Royal', tier: 'plus_max', accent: '#c4a0ff', background: '#1c1730', surface: '#302348', description: 'A polished purple-and-indigo look.' }
]

export default function PremiumMarketplace({ isNexoraPlus, isNexoraPlusMax, appearanceSettings, updateAppearance, onNotice }) {
  const activeTheme = MARKETPLACE_THEMES.find(theme =>
    appearanceSettings?.theme === 'custom' &&
    appearanceSettings?.accent?.toLowerCase() === theme.accent.toLowerCase() &&
    appearanceSettings?.background?.toLowerCase() === theme.background.toLowerCase()
  )?.id

  function applyTheme(theme) {
    const unlocked = theme.tier === 'plus' ? isNexoraPlus : isNexoraPlusMax
    if (!unlocked) {
      onNotice?.(theme.tier === 'plus_max' ? 'This theme requires Nexora Plus Max.' : 'This theme requires Nexora Plus or Plus Max.')
      return
    }
    updateAppearance('accent', theme.accent)
    updateAppearance('background', theme.background)
    updateAppearance('theme', 'custom')
    onNotice?.(`${theme.name} theme applied.`)
  }

  return <section className="nexora-voice-settings-content nexora-premium-marketplace">
    <div className="nexora-voice-settings-heading">
      <span>OFFICIAL THEME COLLECTION</span>
      <h1>Theme Marketplace</h1>
      <p>Explore curated Nexora looks. Preview each palette and apply the ones included with your membership.</p>
    </div>
    <div className="nexora-marketplace-membership-note">
      <span className="nexora-marketplace-note-icon"><Palette size={18}/></span>
      <div><strong>{isNexoraPlusMax ? 'Plus Max unlocked' : isNexoraPlus ? 'Plus collection unlocked' : 'Explore the collection'}</strong>
        <small>{isNexoraPlusMax ? 'All official marketplace themes are available to your account.' : isNexoraPlus ? 'Plus themes are available. Upgrade to Plus Max for the complete collection.' : 'Theme previews are available to everyone. Applying premium themes requires Plus or Plus Max.'}</small>
      </div>
      <span className="nexora-marketplace-plan">{isNexoraPlusMax ? 'PLUS MAX' : isNexoraPlus ? 'PLUS' : 'FREE'}</span>
    </div>
    <div className="nexora-marketplace-grid">
      {MARKETPLACE_THEMES.map(theme => {
        const unlocked = theme.tier === 'plus' ? isNexoraPlus : isNexoraPlusMax
        const selected = activeTheme === theme.id
        return <article className={`nexora-marketplace-theme-card ${selected ? 'is-selected' : ''}`} key={theme.id}>
          <div className="nexora-marketplace-theme-preview" style={{ '--market-bg': theme.background, '--market-surface': theme.surface, '--market-accent': theme.accent }}>
            <div className="nexora-marketplace-preview-sidebar"><i/><i/><i/><i/></div>
            <div className="nexora-marketplace-preview-content"><div/><div/><div/><span/></div>
            <div className="nexora-marketplace-preview-dots"><i/><i/><i/></div>
          </div>
          <div className="nexora-marketplace-theme-info">
            <div><strong>{theme.name}</strong><span className={theme.tier === 'plus_max' ? 'is-max' : ''}>{theme.tier === 'plus_max' ? 'PLUS MAX' : 'PLUS'}</span></div>
            <p>{theme.description}</p>
            <div className="nexora-marketplace-theme-colors"><i style={{ background: theme.background }}/><i style={{ background: theme.surface }}/><i style={{ background: theme.accent }}/></div>
            <button type="button" onClick={() => applyTheme(theme)} disabled={!unlocked || selected}>
              {selected ? <><Check size={14}/> Applied</> : unlocked ? <><Sparkles size={14}/> Apply theme</> : <><Lock size={14}/> {theme.tier === 'plus_max' ? 'Plus Max' : 'Plus'} required</>}
            </button>
          </div>
        </article>
      })}
    </div>
    <p className="nexora-marketplace-footnote"><Crown size={14}/> Official Nexora themes are included with the relevant membership. Applying a theme changes this device's appearance preferences; it does not change your profile theme.</p>
  </section>
}
