import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import NexoraServerInviteCard from './components/NexoraServerInviteCard'
import { createPortal } from 'react-dom'
import {
  Hash, Plus, Search, Bell, Users, Inbox, Headphones, Sparkles,
  CircleHelp, LogOut, LoaderCircle, MessageCircle, Eye, EyeOff, X,
  Check, ChevronDown, AlertCircle, Send, Smile, UserPlus, UserMinus, MessageSquare, ArrowLeft, ShieldCheck,
  Settings, CalendarPlus, FolderPlus, Pencil, Info, Copy, Link, Zap, ChevronRight, PlusCircle, Crown, Gavel, ClipboardList, Mic, MicOff, VolumeX, PhoneOff, Volume2, AudioLines, SlidersHorizontal, Activity, Star, Pin, RefreshCw, CheckCircle2, VideoOff, MonitorUp, ShieldAlert, Gamepad2, Lock, Bot, Music2, Palette, Image as ImageIcon, LifeBuoy, TrendingUp, Compass, Rocket
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import FormattedMessage from './components/FormattedMessage'
import ScreenSharePanel from './components/ScreenSharePanel'
import VoiceMusicBot from './components/VoiceMusicBot'
import PremiumMarketplace from './components/PremiumMarketplace'
import PlusMaxThemeStudio from './components/PlusMaxThemeStudio'
import PlusMaxDashboard from './components/PlusMaxDashboard'
import PremiumMediaGallery from './components/PremiumMediaGallery'
import NexoraAdminControlCenter from './components/NexoraAdminControlCenter'
import NexoraSupportCenter from './components/NexoraSupportCenter'
import NexoraAdminOperations from './components/NexoraAdminOperations'
import NexoraAdminAuditLogs from './components/NexoraAdminAuditLogs'
import NexoraAdminSecurityCenter from './components/NexoraAdminSecurityCenter'
import NexoraStaffPermissions from './components/NexoraStaffPermissions'
import NexoraSocialDiscovery from './components/NexoraSocialDiscovery'
import NexoraCommunityUniverse from './components/NexoraCommunityUniverse'
import NexoraEvolutionHub from './components/NexoraEvolutionHub'
import NexoraInfinityHub from './components/NexoraInfinityHub'
import NexoraGamingHub from './components/NexoraGamingHub'
import NexoraDesktopExperience from './components/NexoraDesktopExperience'
import NexoraOverlayPage from './components/NexoraOverlayPage'
import NexoraCommunitySuite from './components/NexoraCommunitySuite'
import useNexoraPlatformFlags from './hooks/useNexoraPlatformFlags'
import FormattedComposerInput from './components/FormattedComposerInput'
import { extractCommunityAssetArchive } from './utils/communityAssetArchive'
import ChannelSettingsModal from './components/ChannelSettingsModal'

const PRESENCE_STATUS_OPTIONS = [
  { value: 'online', label: 'Online', description: 'You are available.' },
  { value: 'idle', label: 'Idle', description: 'You may be away.' },
  { value: 'dnd', label: 'Do Not Disturb', description: 'Silence message notifications and sounds.' },
  { value: 'invisible', label: 'Invisible', description: 'Appear offline to other members.' }
]

const VOICE_SOUNDBOARD_SOUNDS = [
  { id: 'ping', label: 'Ping', symbol: '◉' },
  { id: 'pop', label: 'Pop', symbol: '●' },
  { id: 'chime', label: 'Chime', symbol: '♫' },
  { id: 'drum', label: 'Drum', symbol: '◌' },
  { id: 'sparkle', label: 'Sparkle', symbol: '✦' }
]

function normalizePresenceStatus(status) {
  return PRESENCE_STATUS_OPTIONS.some(option => option.value === status) ? status : 'online'
}

const COMMUNITY_ROLE_PERMISSIONS = [
  { key: 'kick_members', label: 'Kick Members', description: 'Remove members from this community.' },
  { key: 'ban_members', label: 'Ban Members', description: 'Ban members and prevent them from rejoining.' },
  { key: 'timeout_members', label: 'Timeout Members', description: 'Temporarily restrict a member from participating.' },
  { key: 'manage_messages', label: 'Manage Messages', description: 'Moderate or remove messages.' },
  { key: 'bypass_slowmode', label: 'Bypass Slowmode', description: 'Send messages without waiting for channel slowmode.' },
  { key: 'manage_channels', label: 'Manage Channels', description: 'Create, edit, and remove channels.' },
  { key: 'manage_invites', label: 'Manage Invites', description: 'Create and manage community invitations.' },
  { key: 'manage_roles', label: 'Manage Roles', description: 'Create and edit community roles.' },
  { key: 'view_audit_log', label: 'View Audit Log', description: 'View the community moderation and activity log.' },
  { key: 'manage_server', label: 'Manage Server', description: 'Change community settings.' }
]

function NexoraSelect({ value, onChange, options = [], disabled = false, ariaLabel = 'Choose an option', className = '' }) {
  const [open, setOpen] = useState(false)
  const [menuStyle, setMenuStyle] = useState(null)
  const rootRef = useRef(null)
  const menuRef = useRef(null)
  const selected = options.find(option => String(option.value) === String(value)) || options[0]

  useEffect(() => {
    if (!open) return
    const updateMenuPosition = () => {
      const trigger = rootRef.current?.querySelector('.nexora-select-trigger')
      if (!trigger) return
      const rect = trigger.getBoundingClientRect()
      const estimatedHeight = Math.min(Math.max(options.length * 42 + 8, 48), 240)
      const spaceBelow = window.innerHeight - rect.bottom - 8
      const spaceAbove = rect.top - 8
      const openUp = spaceBelow < Math.min(estimatedHeight, 150) && spaceAbove > spaceBelow
      const availableHeight = Math.max(90, openUp ? spaceAbove : spaceBelow)
      setMenuStyle({
        position: 'fixed',
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        top: openUp ? 'auto' : `${rect.bottom + 6}px`,
        bottom: openUp ? `${window.innerHeight - rect.top + 6}px` : 'auto',
        maxHeight: `${Math.min(estimatedHeight, availableHeight, 240)}px`,
        zIndex: 10050
      })
    }
    const frame = requestAnimationFrame(updateMenuPosition)
    const handlePointer = event => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKey = event => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    window.addEventListener('resize', updateMenuPosition)
    window.addEventListener('scroll', updateMenuPosition, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', updateMenuPosition)
      window.removeEventListener('scroll', updateMenuPosition, true)
    }
  }, [open, options.length])

  return <div ref={rootRef} className={`nexora-select ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''} ${className}`}>
    <button type="button" className="nexora-select-trigger" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen(current => !current)}>
      <span>{selected?.label ?? 'Select an option'}</span><ChevronDown size={15}/>
    </button>
    {open && menuStyle && createPortal(
      <div ref={menuRef} className="nexora-select-menu" style={menuStyle} role="listbox" aria-label={ariaLabel}>
        {options.map(option => <button type="button" role="option" aria-selected={String(option.value) === String(value)} key={String(option.value)} className={`nexora-select-option ${String(option.value) === String(value) ? 'selected' : ''}`} onClick={() => { onChange(option.value); setOpen(false) }}>
          <span>{option.label}</span>{String(option.value) === String(value) && <Check size={14}/>}
        </button>)}
        {options.length === 0 && <div className="nexora-select-empty">No options available</div>}
      </div>,
      document.body
    )}
  </div>
}
function initials(name = 'Nexora user') {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'N'
}

function userTagLabel(tag) {
  return tag ? `#${tag}` : '#----'
}

function memberMatchesSearch(member, query) {
  const value = query.trim().toLowerCase()
  if (!value) return false
  const hashIndex = value.lastIndexOf('#')
  if (hashIndex >= 0) {
    const namePart = value.slice(0, hashIndex).trim()
    const tagPart = value.slice(hashIndex + 1).trim()
    const tagMatches = tagPart ? String(member.user_tag || '').toLowerCase() === tagPart : true
    const nameMatches = namePart ? (member.display_name || '').toLowerCase() === namePart : true
    return tagMatches && nameMatches
  }
  return (member.display_name || '').toLowerCase().includes(value)
}

function getDefaultAvatarColor(seed = '') {
  const palette = ['#5865F2', '#3B82C4', '#248A83', '#3B9B68', '#B77932', '#C05B79', '#9B59B6', '#536D9E', '#6874C8', '#B04E91']
  let hash = 2166136261
  for (const char of String(seed || 'Nexora user')) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return palette[(hash >>> 0) % palette.length]
}

function Avatar({ name, url, className = '', decoration = 'none', seed = '' }) {
  const decorationClass = decoration && decoration !== 'none' ? `nexora-avatar-decoration decoration-${decoration}` : ''
  const fallbackColor = getDefaultAvatarColor(seed || name)
  return (
    <div className={`avatar ${className} ${decorationClass} ${!url ? 'nexora-default-avatar' : ''}`} title={name} style={!url ? { backgroundColor: fallbackColor } : undefined}>
      {url
        ? <img src={url} alt="" className="nexora-avatar-image" />
        : <img src="/nexora-default-user.svg" alt="" className="nexora-default-user-icon" />}
    </div>
  )
}


const PROFILE_GAME_ARTWORK = {
  valorant: 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/valorant.svg',
  fortnite: 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/fortnite.svg',
  minecraft: 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/minecraft.svg',
  roblox: 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/roblox.svg',
  'league of legends': 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/lol.svg',
  'among us': 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/among-us.svg',
  'clash royale': 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/clash-royale.svg',
  'world of warcraft': 'https://raw.githubusercontent.com/klimentsii/games-icons/main/icons/wow.svg'
}

function getProfileGameArtwork(game) {
  const normalized = String(game || '').trim().toLowerCase().replace(/\s+/g, ' ')
  return PROFILE_GAME_ARTWORK[normalized] || ''
}

function ProfileGameCard({ game, featured = false }) {
  const [imageFailed, setImageFailed] = useState(false)
  const artwork = getProfileGameArtwork(game)
  return (
    <div className={`nexora-profile-game-card ${featured ? 'is-featured' : ''}`}>
      <div className="nexora-profile-game-art">
        {artwork && !imageFailed
          ? <img src={artwork} alt="" loading="lazy" onError={() => setImageFailed(true)} />
          : <Gamepad2 size={featured ? 30 : 22}/>}
      </div>
      <strong>{game}</strong>
      {featured && <span>FEATURED GAME</span>}
    </div>
  )
}

function GameActivityCard({ activity }) {
  const [now, setNow] = useState(Date.now())
  const [failedArtworkUrl, setFailedArtworkUrl] = useState('')

  useEffect(() => {
    if (!activity?.startedAt) return undefined
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(intervalId)
  }, [activity?.startedAt])

  const elapsedMinutes = activity?.startedAt ? Math.max(0, Math.floor((now - Number(activity.startedAt)) / 60000)) : null
  const durationLabel = elapsedMinutes === null
    ? 'Playing on Nexora Desktop'
    : elapsedMinutes < 1
      ? 'Playing for less than a minute'
      : elapsedMinutes >= 60
        ? `Playing for ${Math.floor(elapsedMinutes / 60)}h ${elapsedMinutes % 60}m`
        : `Playing for ${elapsedMinutes}m`
  const artworkAvailable = activity?.artworkUrl && failedArtworkUrl !== activity.artworkUrl

  return (
    <div className="nexora-game-activity-card">
      {artworkAvailable
        ? <img className="nexora-game-activity-artwork" src={activity.artworkUrl} alt="" loading="lazy" onError={() => setFailedArtworkUrl(activity.artworkUrl)} />
        : <span className="nexora-game-activity-icon"><Gamepad2 size={19}/></span>}
      <span>
        <strong>{activity.name}</strong>
        <small>{durationLabel}</small>
      </span>
      <i>LIVE</i>
    </div>
  )
}

function AuthScreen() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [sex, setSex] = useState('')
  const [birthday, setBirthday] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setSuccess('')
    try {
      if (mode === 'signup') {
        if (email.trim().toLowerCase() !== confirmEmail.trim().toLowerCase()) {
          throw new Error('Your email addresses do not match.')
        }
        if (!birthday) throw new Error('Please enter your birthday.')
        if (birthday > new Date().toISOString().slice(0, 10)) {
          throw new Error('Birthday cannot be in the future.')
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: {
            display_name: displayName.trim() || email.split('@')[0],
            birthday,
            ...(sex ? { sex } : {})
          } }
        })
        if (error) throw error
        if (data.session) setSuccess('Account created! You are signing in…')
        else setSuccess('Account created. Check your email to confirm your address, then sign in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }

  function switchMode(nextMode) {
    setMode(nextMode); setError(''); setSuccess('')
  }

  return <div className={`nexora-auth-v2 ${mode === 'signup' ? 'nexora-auth-signup' : 'nexora-auth-login'}`}>
    <div className="nexora-auth-orb nexora-auth-orb-one" />
    <div className="nexora-auth-orb nexora-auth-orb-two" />
    <div className="nexora-auth-stars" aria-hidden="true">✦　 ·　　 ✧　　　　 ·　✦　　　　✧</div>
    <div className="nexora-auth-layout">
      <section className="nexora-auth-brand-panel">
        <div className="nexora-auth-brand-mark">N</div>
        <div className="nexora-auth-wordmark">Nexora</div>
        <div className="nexora-auth-tagline">Connect. Chat. Belong.</div>
        <p className="nexora-auth-intro">Your communities, conversations, and people — all in one place.</p>
        <div className="nexora-auth-feature-list">
          <div className="nexora-auth-feature"><span>ϟ</span><div><strong>Fast &amp; secure</strong><small>Your conversations stay yours</small></div></div>
          <div className="nexora-auth-feature"><span>♧</span><div><strong>Build your community</strong><small>Connect with people who share your interests</small></div></div>
          <div className="nexora-auth-feature"><span>✧</span><div><strong>Powerful tools</strong><small>Roles, channels, and moderation</small></div></div>
        </div>
      </section>

      <section className="nexora-auth-card">
        <div className="nexora-auth-tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>↪ <span>Sign In</span></button>
          <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>＋ <span>Create Account</span></button>
        </div>
        <div className="nexora-auth-card-heading">
          <div className="nexora-auth-mini-mark">N</div>
          <h1>{mode === 'login' ? 'Welcome back!' : 'Join Nexora'}</h1>
          <p>{mode === 'login' ? 'Sign in to your Nexora account' : 'Create your account and find your people'}</p>
        </div>
        <form onSubmit={submit} className="nexora-auth-form">
          {mode === 'signup' && <>
            <label>DISPLAY NAME<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="How should we call you?" maxLength={32} autoComplete="nickname" /></label>
            <label>EMAIL ADDRESS<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
            <label>CONFIRM EMAIL<input type="email" autoComplete="email" required value={confirmEmail} onChange={e => setConfirmEmail(e.target.value)} placeholder="Enter your email again" /></label>
            <div className="nexora-auth-field-grid">
              <label>SEX <span className="nexora-auth-optional">OPTIONAL</span><NexoraSelect value={sex} onChange={setSex} ariaLabel="Sex" options={[{ value: "", label: "Prefer not to say" }, { value: "female", label: "Female" }, { value: "male", label: "Male" }, { value: "intersex", label: "Intersex" }]}/></label>
              <label>BIRTHDAY<input type="date" required max={new Date().toISOString().slice(0, 10)} value={birthday} onChange={e => setBirthday(e.target.value)} /></label>
            </div>
          </>}
          {mode === 'login' && <label>EMAIL ADDRESS<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>}
          <label>PASSWORD<div className="nexora-auth-password"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
          {error && <div className="auth-alert error"><AlertCircle size={16}/>{error}</div>}
          {success && <div className="auth-alert success"><Check size={16}/>{success}</div>}
          <button className="nexora-auth-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : null}<span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span><b>→</b></button>
        </form>
        <div className="nexora-auth-switch">{mode === 'login' ? "Don't have an account?" : 'Already have an account?'} <button type="button" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Create one now →' : 'Sign in'}</button></div>
        <div className="nexora-auth-foot"><span /> Secure authentication powered by Supabase</div>
      </section>
    </div>
  </div>
}

function SetupScreen() {
  return <div className="setup-screen"><div className="setup-card">
    <div className="auth-brand"><div className="brand-symbol">N<span>.</span></div><span>NEXORA</span></div>
    <div className="setup-icon"><AlertCircle size={25}/></div><h1>Connect your Nexora backend</h1>
    <p>The app is ready for online accounts and messaging. Add your Supabase project keys to activate the connection.</p>
    <ol><li>Create a project at <a href="https://supabase.com" target="_blank" rel="noreferrer">supabase.com</a>.</li><li>In the Nexora project folder, make a copy of <code>.env.example</code> named <code>.env</code>.</li><li>Paste your Project URL and anon/public key into that file.</li><li>Run the SQL setup script in Supabase SQL Editor, then restart Nexora.</li></ol>
    <div className="setup-note"><AlertCircle size={17}/> Never put your Supabase service-role key in this desktop app. Use only the anon/public key.</div>
    <div className="setup-file">Files included: <b>supabase/schema.sql</b> and <b>.env.example</b></div>
  </div></div>
}

const SERVER_TAG_GLYPHS = [
  { value: 'nova', label: 'Nova' },
  { value: 'crown', label: 'Crown' },
  { value: 'aegis', label: 'Aegis' },
  { value: 'surge', label: 'Surge' },
  { value: 'orbit', label: 'Orbit' },
]

function ServerTagGlyph({ name = 'nova', size = 17 }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  return <svg className={`nexora-server-tag-glyph glyph-${name}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>
    {name === 'crown' ? <><path d="M4 17.5 2.8 7.2l5.1 4.1L12 4l4.1 7.3 5.1-4.1-1.2 10.3H4Z"/><path d="M5 20h14M7 17.5l.5 2.5m9-2.5-.5 2.5"/></> :
      name === 'aegis' ? <><path d="M12 2.8 20 6v5.3c0 4.8-3.1 7.8-8 9.9-4.9-2.1-8-5.1-8-9.9V6l8-3.2Z"/><path d="m12 7 1.4 3 3.3.4-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.4L12 7Z"/></> :
      name === 'surge' ? <><path d="M13.5 2.8 5.8 13h5.1l-.5 8.2L18.2 11h-5.1l.4-8.2Z"/><path d="M3.5 6.2h2m13 11.6h2"/></> :
      name === 'orbit' ? <><circle cx="12" cy="12" r="3.1"/><ellipse cx="12" cy="12" rx="10" ry="5.2" transform="rotate(-32 12 12)"/><path d="m18.7 5.4 1.1-1.1M4.2 18.6l-1 1"/></> :
      <><path d="m12 2.7 2.3 6.9 6.9 2.4-6.9 2.3-2.3 7-2.4-7-6.9-2.3 6.9-2.4L12 2.7Z"/><path d="m19 2 .6 1.8 1.8.6-1.8.6L19 7l-.6-2-1.8-.6 1.8-.6L19 2Z"/></>}
  </svg>
}

export default function App() {
  const [session, setSession] = useState(null)
  const platformFeatureFlags = useNexoraPlatformFlags(supabase, session?.user?.id)
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [channels, setChannels] = useState([])
  const [channelCategories, setChannelCategories] = useState([])
  const [channelSettingsTarget, setChannelSettingsTarget] = useState(null)
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false)
  const [createCategoryName, setCreateCategoryName] = useState('')
  const [createCategoryBusy, setCreateCategoryBusy] = useState(false)
  const [createCategoryError, setCreateCategoryError] = useState('')
  const [communities, setCommunities] = useState([])
  const [profileTagCommunities, setProfileTagCommunities] = useState([])
  const [profileTagCommunitiesLoading, setProfileTagCommunitiesLoading] = useState(false)
  const [profileServerTagsByUser, setProfileServerTagsByUser] = useState({})
  const [activeCommunityId, setActiveCommunityId] = useState(null)
  const [communityWelcomePrompt, setCommunityWelcomePrompt] = useState(null)
  const [communityMemberIds, setCommunityMemberIds] = useState([])
  const [communityModal, setCommunityModal] = useState(false)
  const [communityMode, setCommunityMode] = useState('create')
  const [communityName, setCommunityName] = useState('')
  const [inviteInput, setInviteInput] = useState('')
  const [communityBusy, setCommunityBusy] = useState(false)
  const [communityMenuOpen, setCommunityMenuOpen] = useState(false)
  const [communitySettings, setCommunitySettings] = useState({ name: '', description: '', icon_url: '', banner_url: '' })
  const [communitySettingsSaving, setCommunitySettingsSaving] = useState(false)
  const communityIconInputRef = useRef(null)
  const [communityIconUploading, setCommunityIconUploading] = useState(false)
  const communityBannerInputRef = useRef(null)
  const [communityBannerUploading, setCommunityBannerUploading] = useState(false)
  const [serverSettingsTab, setServerSettingsTab] = useState('overview')
  const [serverFeatureHub, setServerFeatureHub] = useState('infinity')
  const [channelSettingsSavingId, setChannelSettingsSavingId] = useState('')
  const [communityInvites, setCommunityInvites] = useState([])
  const [communityInvitesLoading, setCommunityInvitesLoading] = useState(false)
  const [communityInviteCreating, setCommunityInviteCreating] = useState(false)
  const [serverInviteModalOpen, setServerInviteModalOpen] = useState(false)
  const [serverInviteSearch, setServerInviteSearch] = useState('')
  const [serverInviteLink, setServerInviteLink] = useState('')
  const [serverInviteExpiryHours, setServerInviteExpiryHours] = useState('720')
  const [serverInviteEditing, setServerInviteEditing] = useState(false)
  const [serverInviteLoading, setServerInviteLoading] = useState(false)
  const [serverInviteSendingId, setServerInviteSendingId] = useState('')
  const [serverInviteSentIds, setServerInviteSentIds] = useState([])
  const [inviteExpiryHours, setInviteExpiryHours] = useState('168')
  const [inviteMaxUses, setInviteMaxUses] = useState('')
  const [automodSettings, setAutomodSettings] = useState({ block_invites: false, block_external_links: false, block_banned_words: false, anti_spam: false, max_messages_per_10_seconds: 6, banned_words: [] })
  const [automodWordsDraft, setAutomodWordsDraft] = useState('')
  const [automodEvents, setAutomodEvents] = useState([])
  const [automodLoading, setAutomodLoading] = useState(false)
  const [automodSaving, setAutomodSaving] = useState(false)
  const [serverMemberSearch, setServerMemberSearch] = useState('')
  const [serverRosterSearch, setServerRosterSearch] = useState('')
  const [auditLogs, setAuditLogs] = useState([])
  const [auditLogsLoading, setAuditLogsLoading] = useState(false)
  const [communityBans, setCommunityBans] = useState([])
  const [communityBansLoading, setCommunityBansLoading] = useState(false)
  const [communityUnbanBusyId, setCommunityUnbanBusyId] = useState('')
  const [auditFilter, setAuditFilter] = useState('all')
  const [auditSearch, setAuditSearch] = useState('')
  const [expandedAuditLogIds, setExpandedAuditLogIds] = useState(() => new Set())
  const [moderationDialog, setModerationDialog] = useState(null)
  const [moderationReason, setModerationReason] = useState('')
  const [moderationBusy, setModerationBusy] = useState(false)
  const [communityRoles, setCommunityRoles] = useState([])
  const [communityRoleAssignments, setCommunityRoleAssignments] = useState({})
  const [draggedCommunityRoleId, setDraggedCommunityRoleId] = useState(null)
  const [draggedSidebarItem, setDraggedSidebarItem] = useState(null)
  const [communityRolesLoading, setCommunityRolesLoading] = useState(false)
  const [communityRoleSaving, setCommunityRoleSaving] = useState(false)
  const [communityRoleEditorOpen, setCommunityRoleEditorOpen] = useState(false)
  const [editingCommunityRoleId, setEditingCommunityRoleId] = useState(null)
  const [communityRoleDraft, setCommunityRoleDraft] = useState({ name: '', color: '#99AAB5', permissions: {} })
  const [activeChannel, setActiveChannel] = useState(null)
  const [activeVoiceChannelId, setActiveVoiceChannelId] = useState(null)
  const [voiceChatMessages, setVoiceChatMessages] = useState([])
  const [voiceChatDraft, setVoiceChatDraft] = useState('')
  const [voiceChatBusy, setVoiceChatBusy] = useState(false)
  const [stageParticipants, setStageParticipants] = useState([])
  const [stageActionBusy, setStageActionBusy] = useState(false)
  const voiceChatMessagesEndRef = useRef(null)
  const [joinedVoiceChannelId, setJoinedVoiceChannelId] = useState(null)
  const screenShareOpenPickerRef = useRef(null)
  const screenSharePickerPendingRef = useRef(false)
  const [voiceMembers, setVoiceMembers] = useState([])
  const [voiceLiveShares, setVoiceLiveShares] = useState({})
  const handleVoiceLiveSharesChange = useCallback(nextShares => setVoiceLiveShares(nextShares || {}), [])
  const [voiceLiveUsers, setVoiceLiveUsers] = useState({})
  const handleVoiceLiveUsersChange = useCallback(nextUsers => setVoiceLiveUsers(nextUsers || {}), [])
  const [voiceMembersByChannel, setVoiceMembersByChannel] = useState({})
  const [voicePresenceStatus, setVoicePresenceStatus] = useState('disconnected')
  const [voiceMicMuted, setVoiceMicMuted] = useState(false)
  const [voiceDeafened, setVoiceDeafened] = useState(false)
  const voiceMicMutedRef = useRef(false)
  const voiceDeafenedRef = useRef(false)
  const [voiceIsSpeaking, setVoiceIsSpeaking] = useState(false)
  const [voiceLocalStream, setVoiceLocalStream] = useState(null)
  const voiceLocalStreamRef = useRef(null)
  const [remoteVoiceStreams, setRemoteVoiceStreams] = useState({})
  const voicePeerConnectionsRef = useRef(new Map())
  const voiceOfferStartedRef = useRef(new Set())
  const voicePresenceChannelRef = useRef(null)
  const [voiceSoundboardOpen, setVoiceSoundboardOpen] = useState(false)
  const [voiceSoundboardEnabled, setVoiceSoundboardEnabled] = useState(true)
  const [voiceSoundboardVolume, setVoiceSoundboardVolume] = useState(70)
  const voiceSoundboardVolumeRef = useRef(70)
  voiceSoundboardVolumeRef.current = voiceSoundboardVolume
  const voiceSoundboardEnabledRef = useRef(true)
  voiceSoundboardEnabledRef.current = voiceSoundboardEnabled
  const voiceSoundboardLastPlayedRef = useRef(0)
  const voiceSoundboardRemoteCooldownRef = useRef(new Map())
  const voiceJoinedAtRef = useRef(null)
  const voicePeerRemovalTimersRef = useRef(new Map())
  const voiceStatusOverridesRef = useRef(new Map())
  const voiceMembershipOverridesRef = useRef(new Map())
  const voiceJoinAttemptRef = useRef(0)
  const voiceJoinTimingRef = useRef(null)
  const voiceJoinInProgressRef = useRef(false)
  const [voiceAudioSettings, setVoiceAudioSettings] = useState(() => {
    const defaults = { inputDeviceId: 'default', outputDeviceId: 'default', inputVolume: 100, outputVolume: 100, echoCancellation: true, noiseSuppression: true, autoGainControl: false }
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem('nexora-voice-audio-settings') || '{}')) } } catch { return defaults }
  })
  const [audioInputDevices, setAudioInputDevices] = useState([])
  const [audioOutputDevices, setAudioOutputDevices] = useState([])
  const [audioDevicesLoading, setAudioDevicesLoading] = useState(false)
  const [voiceSettingsApplying, setVoiceSettingsApplying] = useState(false)
  const [voiceSettingsError, setVoiceSettingsError] = useState('')
  const [micTestStream, setMicTestStream] = useState(null)
  const [micTestRunning, setMicTestRunning] = useState(false)
  const [micTestLevel, setMicTestLevel] = useState(0)
  const voiceRawStreamRef = useRef(null)
  const voiceInputAudioContextRef = useRef(null)
  const voiceInputGainRef = useRef(null)
  const micTestOwnedStreamRef = useRef(null)
  const micTestAnimationRef = useRef(0)
  const voiceAudioElementsRef = useRef(new Map())
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [channelReplyTo, setChannelReplyTo] = useState(null)
  const [profile, setProfile] = useState(null)
  const avatarInputRef = useRef(null)
  const bannerInputRef = useRef(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)
  const [editAvatarDecoration, setEditAvatarDecoration] = useState('none')
  const [editProfileEffect, setEditProfileEffect] = useState('none')
  const [editProfileTheme, setEditProfileTheme] = useState('default')
  const [editProfileBackground, setEditProfileBackground] = useState('none')
  const [editProfileAccent, setEditProfileAccent] = useState('#8b7cff')
  const [profileSaving, setProfileSaving] = useState(false)
  const [editDisplayName, setEditDisplayName] = useState('')
  const [editSelectedServerTagCommunityId, setEditSelectedServerTagCommunityId] = useState('')
  const [editAboutMe, setEditAboutMe] = useState('')
  const [editCustomStatus, setEditCustomStatus] = useState('')
  const [editCustomStatusEmoji, setEditCustomStatusEmoji] = useState('')
  const [editFavoriteGames, setEditFavoriteGames] = useState('')
  const [editFeaturedGame, setEditFeaturedGame] = useState('')
  const [editFavoriteActivities, setEditFavoriteActivities] = useState('')
  const [editShowcaseOrder, setEditShowcaseOrder] = useState(['about', 'games', 'activities'])
  const [securityPasswordCurrent, setSecurityPasswordCurrent] = useState('')
  const [securityPasswordNew, setSecurityPasswordNew] = useState('')
  const [securityPasswordConfirm, setSecurityPasswordConfirm] = useState('')
  const [securityPasswordBusy, setSecurityPasswordBusy] = useState(false)
  const [securityPasswordError, setSecurityPasswordError] = useState('')
  const [securityPasswordMessage, setSecurityPasswordMessage] = useState('')
  const [securityEmailCurrentPassword, setSecurityEmailCurrentPassword] = useState('')
  const [securityEmailNew, setSecurityEmailNew] = useState('')
  const [securityEmailConfirm, setSecurityEmailConfirm] = useState('')
  const [securityEmailBusy, setSecurityEmailBusy] = useState(false)
  const [securityEmailError, setSecurityEmailError] = useState('')
  const [securityEmailMessage, setSecurityEmailMessage] = useState('')
  const [securitySessionBusy, setSecuritySessionBusy] = useState(false)
  const [premiumMembership, setPremiumMembership] = useState(null)
  const [premiumMemberships, setPremiumMemberships] = useState([])
  const [premiumMembershipLoading, setPremiumMembershipLoading] = useState(false)
  const [membershipCoreLoading, setMembershipCoreLoading] = useState(false)
  const [membershipCoreEntitlements, setMembershipCoreEntitlements] = useState(null)
  const [membershipCoreTrial, setMembershipCoreTrial] = useState(null)
  const [membershipTrialEligible, setMembershipTrialEligible] = useState(false)
  const [membershipSubscriptions, setMembershipSubscriptions] = useState([])
  const [membershipAudit, setMembershipAudit] = useState([])
  const [membershipPrices, setMembershipPrices] = useState([])
  const [membershipCheckoutBusy, setMembershipCheckoutBusy] = useState('')
  const [membershipPortalBusy, setMembershipPortalBusy] = useState(false)
  const [membershipRefreshBusy, setMembershipRefreshBusy] = useState(false)
  const [membershipBillingInterval, setMembershipBillingInterval] = useState('monthly')
  const [memberProgress, setMemberProgress] = useState({ xp: {}, badges: {} })
  const [badgeTargetUserId, setBadgeTargetUserId] = useState('')
  const [badgeToGrant, setBadgeToGrant] = useState('creator')
  const [badgeActionBusy, setBadgeActionBusy] = useState(false)
  const [premiumMembershipBusy, setPremiumMembershipBusy] = useState(false)
  const [premiumTargetUserId, setPremiumTargetUserId] = useState('')
  const [premiumSelectedPlan, setPremiumSelectedPlan] = useState('plus')
  const [elevateBoosts, setElevateBoosts] = useState([])
  const [elevateLoading, setElevateLoading] = useState(false)
  const [elevateAdminTargetUserId, setElevateAdminTargetUserId] = useState('')
  const [elevateAdminBusy, setElevateAdminBusy] = useState(false)
  const [elevateTransferDestinationId, setElevateTransferDestinationId] = useState('')
  const [communityServerTag, setCommunityServerTag] = useState(null)
  const [serverTagDraft, setServerTagDraft] = useState('')
  const [serverTagIconDraft, setServerTagIconDraft] = useState('nova')
  const [serverTagPreview, setServerTagPreview] = useState(false)
  const [profileServerTagPreview, setProfileServerTagPreview] = useState(null)
  const [serverTagSaving, setServerTagSaving] = useState(false)
  const [serverTagPrivacySaving, setServerTagPrivacySaving] = useState(false)
  const [bannerAdjust, setBannerAdjust] = useState({ x: 50, y: 50, zoom: 1 })
  const [bannerDraftFile, setBannerDraftFile] = useState(null)
  const [bannerDraftUrl, setBannerDraftUrl] = useState('')
  const bannerDragRef = useRef(null)

  useEffect(() => {
    if (!bannerDraftUrl) return
    return () => URL.revokeObjectURL(bannerDraftUrl)
  }, [bannerDraftUrl])
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timeoutId = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timeoutId)
  }, [notice])
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const [newChannel, setNewChannel] = useState('')
  const [newChannelType, setNewChannelType] = useState('text')
  const [newChannelCategoryId, setNewChannelCategoryId] = useState(null)
  const [onlineMembers, setOnlineMembers] = useState([])
  const [automaticallyIdle, setAutomaticallyIdle] = useState(false)
  const [gameActivity, setGameActivity] = useState(null)
  const onlinePresenceChannelRef = useRef(null)
  const [onlinePresenceReady, setOnlinePresenceReady] = useState(false)
  const [allMembers, setAllMembers] = useState([])
  const [communityBots, setCommunityBots] = useState([])
  const [selectedBotProfile, setSelectedBotProfile] = useState(null)
  const [botReplyBusy, setBotReplyBusy] = useState(false)
  const botReplyInFlightRef = useRef(false)
  const [appDirectoryOpen, setAppDirectoryOpen] = useState(false)
  const [appDirectoryCatalog, setAppDirectoryCatalog] = useState([])
  const [appDirectoryLoading, setAppDirectoryLoading] = useState(false)
  const [appDirectorySearch, setAppDirectorySearch] = useState('')
  const [appDirectoryCategory, setAppDirectoryCategory] = useState('all')
  const [messageReminderTarget, setMessageReminderTarget] = useState(null)
  const [messageReminderAt, setMessageReminderAt] = useState('')
  const [messageReminderSaving, setMessageReminderSaving] = useState(false)
  const [messageAppsTarget, setMessageAppsTarget] = useState(null)
  const [botInstallBusy, setBotInstallBusy] = useState('')
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [dmPopupProfile, setDmPopupProfile] = useState(null)
  const [dmPopupAnchor, setDmPopupAnchor] = useState(null)
  const [isDmDockedProfile, setIsDmDockedProfile] = useState(false)
  const [selectedProfileServerContext, setSelectedProfileServerContext] = useState(false)
  const [selectedProfileAnchor, setSelectedProfileAnchor] = useState(null)
  const [mutualProfileCommunities, setMutualProfileCommunities] = useState([])
  const [mutualProfileCommunitiesLoading, setMutualProfileCommunitiesLoading] = useState(false)
  const [memberContextMenu, setMemberContextMenu] = useState(null)
  const [dmContextMenu, setDmContextMenu] = useState(null)
  const [channelContextMenu, setChannelContextMenu] = useState(null)
  const [deleteChannelConfirm, setDeleteChannelConfirm] = useState(null)
  const [deleteChannelBusy, setDeleteChannelBusy] = useState(false)
  const [dmContextSettings, setDmContextSettings] = useState({ is_pinned: false, is_muted: false, is_ignored: false, note: '', nickname: '' })
  const [friendNicknames, setFriendNicknames] = useState({})
  const [friendNicknameDialog, setFriendNicknameDialog] = useState(null)
  const [friendNicknameDraft, setFriendNicknameDraft] = useState('')
  const [friendNicknameSaving, setFriendNicknameSaving] = useState(false)
  const [selectedProfileRoleIds, setSelectedProfileRoleIds] = useState([])
  const [profileRolesLoading, setProfileRolesLoading] = useState(false)
  const [profileRoleSaving, setProfileRoleSaving] = useState(false)
  const [profileRolePickerOpen, setProfileRolePickerOpen] = useState(false)
  const [mainView, setMainView] = useState('channels')
  useEffect(() => {
    if (platformFeatureFlags.nexora_elevate === false && mainView === 'elevate') setMainView('channels')
  }, [platformFeatureFlags.nexora_elevate, mainView])
  const [userSettingsTab, setUserSettingsTab] = useState('account')
  const [notificationSettings, setNotificationSettings] = useState(() => {
    const defaults = { desktopNotifications: false, messageSounds: true, directMessages: true, serverMessages: true, friendRequests: true, mentions: true }
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem('nexora-notification-settings') || '{}')) } } catch { return defaults }
  })
  const [appearanceSettings, setAppearanceSettings] = useState(() => {
    const defaults = { theme: 'dark', accent: '#8b7cff', background: '#171824' }
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem('nexora-appearance-settings') || '{}')) } } catch { return defaults }
  })
  useEffect(() => {
    const allowedTheme = ['dark', 'midnight', 'amoled', 'lavender', 'custom'].includes(appearanceSettings.theme) ? appearanceSettings.theme : 'dark'
    const allowedMotion = ['none', 'aurora', 'pulse', 'gradient'].includes(appearanceSettings.motion) ? appearanceSettings.motion : 'none'
    const allowedSpeed = ['slow', 'normal', 'fast'].includes(appearanceSettings.motionSpeed) ? appearanceSettings.motionSpeed : 'normal'
    document.documentElement.dataset.nexoraTheme = allowedTheme
    document.documentElement.dataset.nexoraMotion = allowedMotion
    document.documentElement.dataset.nexoraMotionSpeed = allowedSpeed
    try { localStorage.setItem('nexora-appearance-settings', JSON.stringify(appearanceSettings)) } catch {}
    return () => {
      delete document.documentElement.dataset.nexoraTheme
      delete document.documentElement.dataset.nexoraMotion
      delete document.documentElement.dataset.nexoraMotionSpeed
    }
  }, [appearanceSettings])
  const updateAppearance = (key, value) => setAppearanceSettings(current => ({ ...current, [key]: value }))
  const [notificationPermission, setNotificationPermission] = useState(() => {
    if (typeof window !== 'undefined' && typeof window.nexoraDesktop?.showNotification === 'function') return 'granted'
    return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  })
  const [homeMode, setHomeMode] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [userRole, setUserRole] = useState(null)
  const [roleLoading, setRoleLoading] = useState(false)

  useEffect(() => {
    if (!session?.user?.id) {
      setPremiumMembership(null)
      setPremiumMemberships([])
      setPremiumMembershipLoading(false)
      return
    }
    let cancelled = false
    async function loadPremiumMemberships() {
      setPremiumMembershipLoading(true)
      const isStaff = userRole === 'owner' || userRole === 'admin'
      let query = supabase
        .from('nexora_memberships')
        .select('user_id, plan, status, source, granted_by, starts_at, expires_at, updated_at')
        .order('updated_at', { ascending: false })
      // Always load the signed-in user's entitlement so feature checks work outside Settings.
      // Only fetch the full membership list when staff open the membership management page.
      if (!isStaff || userSettingsTab !== 'premium') query = query.eq('user_id', session.user.id)
      const { data, error } = await query
      if (cancelled) return
      if (error) {
        setPremiumMembership(null)
        setPremiumMemberships([])
        setNotice(error.code === '42P01'
          ? 'Nexora Plus needs its SQL migration. Run the migration included with this PR in Supabase SQL Editor.'
          : 'Could not load Nexora Plus memberships: ' + error.message)
      } else {
        const rows = data || []
        setPremiumMemberships(isStaff && userSettingsTab === 'premium' ? rows : [])
        setPremiumMembership(rows.find(item => item.user_id === session.user.id) || null)
        if (isStaff && userSettingsTab === 'premium') {
          setPremiumTargetUserId(current => current || allMembers[0]?.id || '')
        }
      }
      setPremiumMembershipLoading(false)
    }
    loadPremiumMemberships()
    return () => { cancelled = true }
  }, [session?.user?.id, userSettingsTab, userRole, allMembers])

  // Load the signed-in user's Membership Core data only while the Membership Center is open.
  useEffect(() => {
    if (!session?.user?.id || userSettingsTab !== 'premium') return undefined
    let cancelled = false
    async function loadMembershipCenter() {
      setMembershipCoreLoading(true)
      const [entitlementResult, trialResult, eligibilityResult, subscriptionResult, auditResult, priceResult] = await Promise.all([
        supabase.rpc('nexora_get_my_membership_entitlements'),
        supabase.from('nexora_membership_trials').select('plan_key, status, started_at, ends_at, converted_at, canceled_at').eq('user_id', session.user.id).maybeSingle(),
        supabase.rpc('nexora_can_start_plus_trial'),
        supabase.from('nexora_billing_subscriptions').select('id, plan_key, billing_interval, provider, provider_customer_id, status, current_period_start, current_period_end, trial_started_at, trial_ends_at, cancel_at_period_end, canceled_at, created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('nexora_membership_audit_log').select('id, event_type, plan_key, source, created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('nexora_membership_prices').select('plan_key, billing_interval, currency, amount_minor, provider_price_id').eq('is_active', true)
      ])
      if (cancelled) return
      if (entitlementResult.error) {
        setMembershipCoreEntitlements(null)
        setNotice(`Could not load Membership Center: ${entitlementResult.error.message}`)
      } else {
        const entitlement = Array.isArray(entitlementResult.data) ? entitlementResult.data[0] : entitlementResult.data
        setMembershipCoreEntitlements(entitlement || null)
      }
      setMembershipCoreTrial(trialResult.error ? null : trialResult.data || null)
      setMembershipTrialEligible(eligibilityResult.error ? false : eligibilityResult.data === true)
      setMembershipSubscriptions(subscriptionResult.error ? [] : subscriptionResult.data || [])
      setMembershipAudit(auditResult.error ? [] : auditResult.data || [])
      setMembershipPrices(priceResult.error ? [] : priceResult.data || [])
      setMembershipCoreLoading(false)
    }
    loadMembershipCenter()
    return () => { cancelled = true }
  }, [session?.user?.id, userSettingsTab])
  useEffect(() => {
    if (!session?.user?.id) { setElevateBoosts([]); return }
    let cancelled = false
    async function syncAndLoadElevate() {
      setElevateLoading(true)
      const { error: syncError } = await supabase.rpc('nexora_elevate_sync_my_plus_max_boosts')
      if (syncError && syncError.code !== '42883') setNotice(`Could not sync Nexora Elevate boosts: ${syncError.message}`)
      const { data, error } = await supabase.from('nexora_elevate_active_boosts')
        .select('id, user_id, source, community_id, granted_by, last_transferred_at, transfer_available_at, created_at')
        .order('created_at', { ascending: true })
      if (cancelled) return
      if (error) {
        setElevateBoosts([])
        if (error.code !== '42P01' && error.code !== 'PGRST205') setNotice(`Could not load Nexora Elevate: ${error.message}`)
      } else setElevateBoosts(data || [])
      setElevateLoading(false)
    }
    syncAndLoadElevate()
    return () => { cancelled = true }
  }, [session?.user?.id, activeCommunityId, premiumMembership?.status, premiumMembership?.plan, premiumMembership?.expires_at])

  // Refresh periodically so an expired Plus Max entitlement disappears from the UI
  // even when Nexora stays open past the subscription end time.
  useEffect(() => {
    if (!session?.user?.id) return undefined
    const intervalId = window.setInterval(async () => {
      try {
        await supabase.rpc('nexora_elevate_sync_my_plus_max_boosts')
        const { data, error } = await supabase.from('nexora_elevate_active_boosts')
          .select('id, user_id, source, community_id, granted_by, last_transferred_at, transfer_available_at, created_at')
          .order('created_at', { ascending: true })
        if (!error) setElevateBoosts(data || [])
      } catch {
        // Keep the last known boost state if the connection is temporarily unavailable.
      }
    }, 60000)
    return () => window.clearInterval(intervalId)
  }, [session?.user?.id])

  const [adminTab, setAdminTab] = useState('overview')
  const [staffPermissions, setStaffPermissions] = useState(null)
  const [adminCommunities, setAdminCommunities] = useState([])
  const [adminCommunitiesLoading, setAdminCommunitiesLoading] = useState(false)
  const [adminCommunitySearch, setAdminCommunitySearch] = useState('')
  const [selectedAdminCommunityId, setSelectedAdminCommunityId] = useState('')
  const [adminCommunityData, setAdminCommunityData] = useState({ channels: [], members: [], roles: [], assignments: [], messages: [], auditLogs: [], bans: [], profiles: new Map() })
  const [adminCommunityLoading, setAdminCommunityLoading] = useState(false)
  const [adminCommunityTab, setAdminCommunityTab] = useState('overview')
  const [adminRoles, setAdminRoles] = useState([])
  const [adminAnalytics, setAdminAnalytics] = useState({ communities: [], auditLogs: [] })
  const [adminAnalyticsLoading, setAdminAnalyticsLoading] = useState(false)
  const [roleSearch, setRoleSearch] = useState('')
  const [roleSavingId, setRoleSavingId] = useState('')
  const [globalWarnings, setGlobalWarnings] = useState([])
  const [globalBans, setGlobalBans] = useState([])
  const [globalAuditLogs, setGlobalAuditLogs] = useState([])
  const [securityFeedLive, setSecurityFeedLive] = useState(false)
  const [moderationTargetId, setModerationTargetId] = useState('')
  const [globalModerationReason, setGlobalModerationReason] = useState('')
  const [moderationExpiresAt, setModerationExpiresAt] = useState('')
  const [globalModerationBusy, setGlobalModerationBusy] = useState(false)
  const [globalReports, setGlobalReports] = useState([])
  const [botConversationId, setBotConversationId] = useState(null)
  const [botMessages, setBotMessages] = useState([])
  const [botMessagesLoading, setBotMessagesLoading] = useState(false)
  const [botDmClosed, setBotDmClosed] = useState(false)
  const [botCampaigns, setBotCampaigns] = useState([])
  const [botCampaignsLoading, setBotCampaignsLoading] = useState(false)
  const [botAudience, setBotAudience] = useState('all')
  const [botTargetUserId, setBotTargetUserId] = useState('')
  const [botTargetSearch, setBotTargetSearch] = useState('')
  const [botMessageTitle, setBotMessageTitle] = useState('')
  const [botMessageDraft, setBotMessageDraft] = useState('')
  const [botSendBusy, setBotSendBusy] = useState(false)
  const [botConfirmOpen, setBotConfirmOpen] = useState(false)
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportStatusFilter, setReportStatusFilter] = useState('open')
  const [reportDialogMessage, setReportDialogMessage] = useState(null)
  const [reportReason, setReportReason] = useState('')
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [moderationLoading, setModerationLoading] = useState(false)
  const [moderationListTab, setModerationListTab] = useState('warnings')
  const [pendingGlobalWarnings, setPendingGlobalWarnings] = useState([])
  const [warningAcknowledgingId, setWarningAcknowledgingId] = useState('')
  const [friendRequests, setFriendRequests] = useState([])
  const [friends, setFriends] = useState([])
  const [favoriteFriendIds, setFavoriteFriendIds] = useState([])
  const [pinnedFriends, setPinnedFriends] = useState([])
  const [friendListSearch, setFriendListSearch] = useState('')
  const [blockedUsers, setBlockedUsers] = useState([])
  const [blockTargetId, setBlockTargetId] = useState('')
  const [privacySettings, setPrivacySettings] = useState({ friend_request_policy: 'everyone', dm_policy: 'everyone' })
  const [privacySettingsSaving, setPrivacySettingsSaving] = useState(false)
  const [friendSearch, setFriendSearch] = useState('')
  const [friendsTab, setFriendsTab] = useState('all')
  const [friendsActivityFilter, setFriendsActivityFilter] = useState('all')
  const [dmConversations, setDmConversations] = useState([])
  const [closedDmIds, setClosedDmIds] = useState(() => new Set())
  const [dmUnreadCounts, setDmUnreadCounts] = useState({})
  const [activeDm, setActiveDm] = useState(null)
  const [pendingNotificationConversationId, setPendingNotificationConversationId] = useState('')
  const [dmMessages, setDmMessages] = useState([])
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const dmMessagesRef = useRef(dmMessages)
  dmMessagesRef.current = dmMessages
  const [dmDraft, setDmDraft] = useState('')
  const [profileDmDraft, setProfileDmDraft] = useState('')
  const [profileDmBusy, setProfileDmBusy] = useState(false)
  const [selectedProfileNote, setSelectedProfileNote] = useState('')
  const [profileNoteAutoEditUserId, setProfileNoteAutoEditUserId] = useState('')
  const [selectedProfileNoteDraft, setSelectedProfileNoteDraft] = useState('')
  const [selectedProfileNoteEditing, setSelectedProfileNoteEditing] = useState(false)
  const [selectedProfileNoteLoading, setSelectedProfileNoteLoading] = useState(false)
  const [selectedProfileNoteSaving, setSelectedProfileNoteSaving] = useState(false)
  const [dmBusy, setDmBusy] = useState(false)
  const [dmTab, setDmTab] = useState('messages')
  const [dmReplyTo, setDmReplyTo] = useState(null)
  const [dmEditingId, setDmEditingId] = useState('')
  const [dmEditDraft, setDmEditDraft] = useState('')
  const [dmPins, setDmPins] = useState([])
  const [dmMenuMessageId, setDmMenuMessageId] = useState('')
  const [dmMenuPosition, setDmMenuPosition] = useState({ x: 0, y: 0 })
  const [channelMessageMenu, setChannelMessageMenu] = useState(null)
  const [channelEditingId, setChannelEditingId] = useState('')
  const [channelEditDraft, setChannelEditDraft] = useState('')
  const [dmTypingUsers, setDmTypingUsers] = useState([])
  const totalDmUnreadCount = Object.values(dmUnreadCounts).reduce((total, count) => total + (Number(count) || 0), 0)
  const dmTypingChannelRef = useRef(null)
  const dmTypingTimersRef = useRef({})
  const [channelTypingUsers, setChannelTypingUsers] = useState([])
  const channelTypingChannelRef = useRef(null)
  const channelTypingTimersRef = useRef({})
  const [messageReactions, setMessageReactions] = useState({})
  const [emojiPicker, setEmojiPicker] = useState('')
  const [emojiSearch, setEmojiSearch] = useState('')
  const [communityAssets, setCommunityAssets] = useState([])
  const [communityAssetUploadKind, setCommunityAssetUploadKind] = useState('emoji')
  const [communityAssetUploading, setCommunityAssetUploading] = useState(false)
  const communityAssetInputRef = useRef(null)
  const communityAssetArchiveInputRef = useRef(null)
  const [gifPicker, setGifPicker] = useState('')
  const [gifQuery, setGifQuery] = useState('')
  const [gifResults, setGifResults] = useState([])
  const [gifLoading, setGifLoading] = useState(false)
  const [gifError, setGifError] = useState('')
  const emojiChoices = ['😀','😂','🥹','😍','🥰','😎','😭','😡','🤔','🙌','👏','🔥','❤️','💜','💯','👍','👎','🎉','✨','👀','💀','🤝','🙏','🚀']

  useEffect(() => {
    const joinedCommunityIds = [...new Set((communities || []).map(community => community.id).filter(Boolean))]
    if (!session?.user?.id || !joinedCommunityIds.length) { setCommunityAssets([]); return }
    let cancelled = false
    async function loadCommunityAssets() {
      const { data, error } = await supabase.from('community_assets')
        .select('id, community_id, created_by, name, kind, image_url, created_at')
        .in('community_id', joinedCommunityIds)
        .order('created_at', { ascending: true })
      if (cancelled) return
      if (error) { setCommunityAssets([]); return }
      setCommunityAssets(data || [])
    }
    loadCommunityAssets()
    const subscription = supabase.channel('community-assets-all-joined')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_assets' }, loadCommunityAssets)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(subscription) }
  }, [session?.user?.id, communities.map(community => community.id).join(',')])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setAuthLoading(false) }
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  // Load the signed-in user's private note whenever a profile preview is opened.
  useEffect(() => {
    const peerId = selectedProfile?.id
    const userId = session?.user?.id
    let cancelled = false
    setSelectedProfileNote('')
    setSelectedProfileNoteDraft('')
    setSelectedProfileNoteEditing(false)
    if (!peerId || !userId || peerId === userId) {
      setSelectedProfileNoteLoading(false)
      return undefined
    }
    setSelectedProfileNoteLoading(true)
    supabase.from('nexora_profile_notes')
      .select('note')
      .eq('user_id', userId)
      .eq('peer_user_id', peerId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setNotice(`Could not load private note: ${error.message}`)
          return
        }
        const note = data?.note || ''
        setSelectedProfileNote(note)
        setSelectedProfileNoteDraft(note)
        if (profileNoteAutoEditUserId === peerId) {
          setSelectedProfileNoteEditing(true)
          setProfileNoteAutoEditUserId('')
        }
      })
      .finally(() => {
        if (!cancelled) setSelectedProfileNoteLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedProfile?.id, session?.user?.id])

  // Load active global warnings for the signed-in user. They remain pending until acknowledged.
  useEffect(() => {
    if (!session?.user?.id) { setPendingGlobalWarnings([]); return }
    let cancelled = false
    async function loadPendingGlobalWarnings() {
      const { data, error } = await supabase.rpc('nexora_get_pending_global_warnings')
      if (cancelled) return
      if (error) { setNotice(`Could not load Nexora system messages: ${error.message}`); return }
      const warnings = data || []
      setPendingGlobalWarnings(warnings)
      if (warnings.length) { setHomeMode(true); setActiveDm(null); setMainView('system') }
    }
    loadPendingGlobalWarnings()
    return () => { cancelled = true }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session) {
      setUserRole(null)
      setRoleLoading(false)
      return
    }
    let cancelled = false
    setRoleLoading(true)
    async function loadRole() {
      const { data, error } = await supabase
        .from('nexora_user_roles')
        .select('role')
        .eq('user_id', session.user.id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        setUserRole(null)
        setNotice(`Could not load your Nexora role: ${error.message}`)
      } else {
        setUserRole(data?.role || null)
      }
      setRoleLoading(false)
    }
    loadRole()
    return () => { cancelled = true }
  }, [session])

  useEffect(() => {
    if (!session) {
      setChannels([]); setCommunities([]); setActiveCommunityId(null); setMessages([]); setProfile(null); setOnlineMembers([])
      return
    }
    let cancelled = false
    async function load() {
      const [{ data: profileData, error: profileError }, { data: communityData, error: communityError }, { data: membershipData, error: membershipError }] = await Promise.all([
        supabase.from('profiles').select('id, public_id, display_name, user_tag, avatar_url, avatar_decoration, profile_theme, profile_effect, banner_url, banner_position_x, banner_position_y, banner_zoom, status, last_seen, about_me, custom_status, profile_showcase').eq('id', session.user.id).maybeSingle(),
        supabase.from('communities').select('id, name, owner_id, created_at, description, icon_url, banner_url, server_tag, server_tag_icon_url, is_public').order('created_at', { ascending: true }),
        supabase.from('community_members').select('community_id').eq('user_id', session.user.id)
      ])
      if (cancelled) return
      if (profileError) setNotice(`Could not load profile: ${profileError.message}`)
      if (communityError) setNotice(`Could not load communities: ${communityError.message}`)
      if (membershipError) setNotice(`Could not load your server memberships: ${membershipError.message}`)
      const membershipIds = new Set((membershipData || []).map(row => row.community_id).filter(Boolean))
      const nextCommunities = (communityData || []).filter(community =>
        membershipIds.has(community.id) || community.owner_id === session.user.id
      )
      setCommunities(nextCommunities)
      setActiveCommunityId(current => current && nextCommunities.some(c => c.id === current) ? current : nextCommunities[0]?.id || null)
      const { data: membersData, error: membersError } = await supabase
        .from('profiles')
        .select('id, public_id, display_name, user_tag, avatar_url, avatar_decoration, profile_theme, banner_url, banner_position_x, banner_position_y, banner_zoom, status, last_seen, about_me, custom_status, profile_showcase')
        .order('display_name', { ascending: true })

      if (cancelled) return

      if (membersError) {
        setNotice(`Could not load members: ${membersError.message}`)
      } else {
        setAllMembers(membersData || [])
      }
      setProfile(profileData || {
        id: session.user.id,
        display_name: session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Nexora user',
        avatar_url: null
      })
    }
    load()
    return () => { cancelled = true }
  }, [session])

  // Keep the server rail in sync with membership changes made by other users.
  // In particular, a kicked member must lose the server in their own open client.
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) return undefined
    const channel = supabase.channel(`community-membership-sync:${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'community_members'
      }, async payload => {
        if (payload.eventType === 'DELETE') {
          const removedCommunityId = payload.old?.community_id
          if (removedCommunityId) {
            setCommunities(current => current.filter(community => community.id !== removedCommunityId))
            setActiveCommunityId(current => current === removedCommunityId ? null : current)
          }
        }
        const [{ data: memberships, error: membershipsError }, { data: availableCommunities, error: communitiesError }] = await Promise.all([
          supabase.from('community_members').select('community_id').eq('user_id', userId),
          supabase.from('communities').select('id, name, owner_id, created_at, description, icon_url, banner_url, server_tag, server_tag_icon_url, is_public').order('created_at', { ascending: true })
        ])
        if (membershipsError || communitiesError) return
        const joinedIds = new Set((memberships || []).map(row => row.community_id).filter(Boolean))
        const joinedCommunities = (availableCommunities || []).filter(community => joinedIds.has(community.id) || community.owner_id === userId)
        setCommunities(joinedCommunities)
        setActiveCommunityId(current => current && joinedCommunities.some(community => community.id === current) ? current : joinedCommunities[0]?.id || null)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session?.user?.id])

  // Realtime is the fast path; this short reconciliation is a fallback for
  // clients where Postgres DELETE events are unavailable due to publication/RLS setup.
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) return undefined
    let cancelled = false
    const reconcileMemberships = async () => {
      const [{ data: memberships, error: membershipsError }, { data: availableCommunities, error: communitiesError }] = await Promise.all([
        supabase.from('community_members').select('community_id').eq('user_id', userId),
        supabase.from('communities').select('id, name, owner_id, created_at, description, icon_url, banner_url, server_tag, server_tag_icon_url, is_public').order('created_at', { ascending: true })
      ])
      if (cancelled || membershipsError || communitiesError) return
      const joinedIds = new Set((memberships || []).map(row => row.community_id).filter(Boolean))
      const joinedCommunities = (availableCommunities || []).filter(community => joinedIds.has(community.id) || community.owner_id === userId)
      setCommunities(current => {
        const currentIds = current.map(item => item.id).sort().join('|')
        const nextIds = joinedCommunities.map(item => item.id).sort().join('|')
        return currentIds === nextIds ? current : joinedCommunities
      })
      setActiveCommunityId(current => current && joinedCommunities.some(community => community.id === current) ? current : joinedCommunities[0]?.id || null)
    }
    reconcileMemberships()
    const timer = window.setInterval(reconcileMemberships, 1500)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [session?.user?.id])

  useEffect(() => {
    const targetUserId = selectedProfile?.id
    const sharedCommunityIds = communities.map(community => community.id)
    if (!targetUserId || !session?.user?.id || targetUserId === session.user.id || sharedCommunityIds.length === 0) {
      setMutualProfileCommunities([])
      setMutualProfileCommunitiesLoading(false)
      return
    }
    let cancelled = false
    async function loadMutualProfileCommunities() {
      setMutualProfileCommunitiesLoading(true)
      const { data, error } = await supabase
        .from('community_members')
        .select('community_id')
        .eq('user_id', targetUserId)
        .in('community_id', sharedCommunityIds)
      if (cancelled) return
      setMutualProfileCommunitiesLoading(false)
      if (error) {
        setMutualProfileCommunities([])
        return
      }
      const mutualIds = new Set((data || []).map(row => row.community_id))
      setMutualProfileCommunities(communities.filter(community => mutualIds.has(community.id)))
    }
    loadMutualProfileCommunities()
    return () => { cancelled = true }
  }, [selectedProfile?.id, session?.user?.id, communities])

  useEffect(() => {
    if (!session?.user?.id) { setProfileTagCommunities([]); return undefined }
    let cancelled = false
    async function loadProfileTagCommunities() {
      setProfileTagCommunitiesLoading(true)
      const { data: memberships, error: membershipError } = await supabase.from('community_members').select('community_id').eq('user_id', session.user.id)
      if (cancelled) return
      if (membershipError) {
        setProfileTagCommunities([])
        setProfileTagCommunitiesLoading(false)
        setNotice('Could not load your server tags: ' + membershipError.message)
        return
      }
      const ids = [...new Set((memberships || []).map(row => row.community_id).filter(Boolean))]
      if (!ids.length) {
        setProfileTagCommunities([])
        setProfileTagCommunitiesLoading(false)
        return
      }
      const { data, error } = await supabase.from('communities')
        .select('id, name, description, icon_url, banner_url, created_at, server_tag, server_tag_icon_url, is_public')
        .in('id', ids)
        .not('server_tag', 'is', null)
        .order('name', { ascending: true })
      if (cancelled) return
      setProfileTagCommunities(error ? [] : data || [])
      if (error) setNotice('Could not load available server tags: ' + error.message)
      setProfileTagCommunitiesLoading(false)
    }
    loadProfileTagCommunities()
    return () => { cancelled = true }
  }, [session?.user?.id, communities])

  useEffect(() => {
    if (!session?.user?.id || !allMembers.length) { setProfileServerTagsByUser({}); return undefined }
    let cancelled = false
    async function loadMemberServerTags() {
      const userIds = [...new Set(allMembers.filter(member => member?.profile_showcase?.selected_server_tag_community_id).map(member => member.id).filter(Boolean))]
      if (!userIds.length) { setProfileServerTagsByUser({}); return }
      const { data, error } = await supabase.rpc('nexora_get_profile_server_tags', { _user_ids: userIds })
      if (cancelled) return
      if (error) {
        setProfileServerTagsByUser({})
        if (error.code !== '42883') setNotice('Could not load profile server tags: ' + error.message)
        return
      }
      setProfileServerTagsByUser(Object.fromEntries((data || []).map(row => [row.user_id, {
        id: row.community_id,
        name: row.community_name,
        icon_url: row.icon_url,
        description: row.community_description,
        banner_url: row.banner_url,
        created_at: row.community_created_at,
        member_count: row.member_count,
        featured: row.featured,
        server_tag: row.server_tag,
        server_tag_icon_url: row.server_tag_icon_url,
        is_public: row.is_public
      }])))
    }
    loadMemberServerTags()
    return () => { cancelled = true }
  }, [session?.user?.id, allMembers])

  useEffect(() => {
    if (!session || !activeCommunityId || homeMode) { setChannels([]); setChannelCategories([]); setActiveChannel(null); setCommunityMemberIds([]); return }
    let cancelled = false
    async function loadCommunityChannels() {
      const [{ data, error }, { data: membershipData, error: membershipError }, { data: categoryData, error: categoryError }] = await Promise.all([
        supabase.from('channels').select('id, public_id, name, type, user_limit, bitrate, description, position, created_at, community_id, category_id, slowmode_seconds, content_visibility, video_quality, is_private').eq('community_id', activeCommunityId).order('created_at', { ascending: true }),
        supabase.from('community_members').select('user_id').eq('community_id', activeCommunityId),
        supabase.from('community_channel_categories').select('id, community_id, name, position, created_at').eq('community_id', activeCommunityId).order('position', { ascending: true })
      ])
      if (cancelled) return
      if (error) { setNotice(`Could not load channels: ${error.message}`); setChannels([]); return }
      if (membershipError) setNotice(`Could not load community members: ${membershipError.message}`)
      setCommunityMemberIds((membershipData || []).map(member => member.user_id))
      if (categoryError) setNotice(`Could not load channel categories: ${categoryError.message}`)
      setChannelCategories(categoryData || [])
      const channelRows = data || []
      setChannels(channelRows)
      const textRows = channelRows.filter(channel => !['voice', 'stage'].includes(channel.type))
      const voiceRows = channelRows.filter(channel => ['voice', 'stage'].includes(channel.type))
      setActiveChannel(current => current && textRows.some(channel => channel.id === current) ? current : textRows[0]?.id || null)
      setActiveVoiceChannelId(current => current && voiceRows.some(channel => channel.id === current) ? current : voiceRows[0]?.id || null)
    }
    loadCommunityChannels()
    return () => { cancelled = true }
  }, [session, activeCommunityId, homeMode])

  useEffect(() => {
    if (!session?.user?.id || !activeCommunityId || homeMode) {
      setCommunityBots([])
      return
    }
    let cancelled = false
    async function loadCommunityBots() {
      const { data, error } = await supabase
        .from('community_bots')
        .select('id, community_id, bot_key, installed_at, nexora_bot_catalog(bot_key, name, description, avatar_style, commands, is_enabled)')
        .eq('community_id', activeCommunityId)
        .order('installed_at', { ascending: true })
      if (cancelled) return
      if (error) {
        setCommunityBots([])
        if (error.code !== '42P01') setNotice(`Could not load server bots: ${error.message}`)
        return
      }
      setCommunityBots((data || []).map(row => ({ ...row, ...(row.nexora_bot_catalog || {}) })))
    }
    loadCommunityBots()
    const subscription = supabase.channel(`community-bots-${activeCommunityId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_bots', filter: `community_id=eq.${activeCommunityId}` }, loadCommunityBots)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(subscription) }
  }, [session?.user?.id, activeCommunityId, homeMode])

  async function openAppDirectory() {
    setCommunityMenuOpen(false)
    setAppDirectoryOpen(true)
    setAppDirectorySearch('')
    setAppDirectoryCategory('all')
    setAppDirectoryLoading(true)
    const { data, error } = await supabase
      .from('nexora_bot_catalog')
      .select('bot_key, name, description, avatar_style, commands, is_official, is_enabled, created_at')
      .order('name', { ascending: true })
    setAppDirectoryLoading(false)
    if (error) {
      setNotice('Could not load App Directory: ' + error.message)
      setAppDirectoryCatalog([])
      return
    }
    setAppDirectoryCatalog(data || [])
  }

  async function refreshCommunityBots(communityId = activeCommunityId) {
    if (!communityId) return
    const { data, error } = await supabase
      .from('community_bots')
      .select('id, community_id, bot_key, installed_at, nexora_bot_catalog(bot_key, name, description, avatar_style, commands, is_enabled)')
      .eq('community_id', communityId)
      .order('installed_at', { ascending: true })
    if (error) {
      setNotice(`Could not refresh server bots: ${error.message}`)
      return
    }
    setCommunityBots((data || []).map(row => ({ ...row, ...(row.nexora_bot_catalog || {}) })))
  }

  async function installCommunityBot(botKey) {
    if (!activeCommunityId || botInstallBusy) return
    setBotInstallBusy(botKey)
    const communityId = activeCommunityId
    const { error } = await supabase.rpc('nexora_install_server_bot', { _community_id: communityId, _bot_key: botKey })
    if (error) {
      setBotInstallBusy('')
      setNotice(`Could not add bot: ${error.message}`)
      return
    }
    await refreshCommunityBots(communityId)
    setBotInstallBusy('')
    setNotice('Bot added to this server.')
  }

  async function uninstallCommunityBot(botKey) {
    if (!activeCommunityId || botInstallBusy) return
    setBotInstallBusy(botKey)
    const communityId = activeCommunityId
    const { error } = await supabase.rpc('nexora_uninstall_server_bot', { _community_id: communityId, _bot_key: botKey })
    if (error) {
      setBotInstallBusy('')
      setNotice(`Could not remove bot: ${error.message}`)
      return
    }
    await refreshCommunityBots(communityId)
    setBotInstallBusy('')
    setSelectedBotProfile(current => current?.bot_key === botKey ? null : current)
    setNotice('Bot removed from this server.')
  }

  // Load friend requests and accepted friends for the signed-in account.
  useEffect(() => {
    if (!session) {
      setFriendRequests([]); setFriends([]); setDmConversations([]); setActiveDm(null)
      return
    }
    let cancelled = false
    async function loadFriends() {
      const { data, error } = await supabase.from('friend_requests')
        .select('id, user_id, friend_id, status, created_at')
        .or(`user_id.eq.${session.user.id},friend_id.eq.${session.user.id}`)
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) { setNotice(`Could not load friends: ${error.message}`); return }
      const rows = data || []
      setFriendRequests(rows.filter(row => row.status === 'pending'))
      const acceptedIds = rows.filter(row => row.status === 'accepted')
        .map(row => row.user_id === session.user.id ? row.friend_id : row.user_id)
      setFriends([...new Set(acceptedIds)])
    }
    loadFriends()
    const sub = supabase.channel(`friend-requests-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_requests' }, loadFriends)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session])

  // Pinned friends are stored per account and sync across signed-in devices.
  useEffect(() => {
    if (!session) { setPinnedFriends([]); return }
    let cancelled = false
    async function loadPinnedFriends() {
      const { data, error } = await supabase.from('nexora_friend_pins')
        .select('friend_id, pinned_at')
        .eq('user_id', session.user.id)
      if (cancelled) return
      if (error) { setNotice(`Could not load pinned friends: ${error.message}`); return }
      setPinnedFriends(data || [])
    }
    loadPinnedFriends()
    const sub = supabase.channel(`friend-pins-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nexora_friend_pins', filter: `user_id=eq.${session.user.id}` }, loadPinnedFriends)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session])

  // Favorites are stored per account and sync through Supabase across signed-in devices.
  useEffect(() => {
    if (!session) { setFavoriteFriendIds([]); return }
    let cancelled = false
    async function loadFavoriteFriends() {
      const { data, error } = await supabase.from('nexora_friend_favorites')
        .select('friend_id')
        .eq('user_id', session.user.id)
      if (cancelled) return
      if (error) { setNotice(`Could not load favorite friends: ${error.message}`); return }
      setFavoriteFriendIds((data || []).map(row => row.friend_id))
    }
    loadFavoriteFriends()
    const sub = supabase.channel(`friend-favorites-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nexora_friend_favorites', filter: `user_id=eq.${session.user.id}` }, loadFavoriteFriends)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session])

  useEffect(() => {
    if (!session) { setBlockedUsers([]); setBlockTargetId(''); return }
    let cancelled = false
    async function loadBlockedUsers() {
      const { data, error } = await supabase.from('nexora_user_blocks')
        .select('id, blocked_user_id, created_at')
        .eq('blocker_id', session.user.id)
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) { setNotice(`Could not load blocked users: ${error.message}`); return }
      setBlockedUsers(data || [])
    }
    loadBlockedUsers()
    const sub = supabase.channel(`nexora-user-blocks-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nexora_user_blocks', filter: `blocker_id=eq.${session.user.id}` }, loadBlockedUsers)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session])

  useEffect(() => {
    if (!session) {
      setPrivacySettings({ friend_request_policy: 'everyone', dm_policy: 'everyone' })
      return
    }
    let cancelled = false
    async function loadPrivacySettings() {
      const { data, error } = await supabase.from('nexora_privacy_settings')
        .select('friend_request_policy, dm_policy')
        .eq('user_id', session.user.id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        setNotice(`Could not load privacy preferences: ${error.message}`)
        return
      }
      setPrivacySettings({
        friend_request_policy: data?.friend_request_policy || 'everyone',
        dm_policy: data?.dm_policy || 'everyone'
      })
    }
    loadPrivacySettings()
    return () => { cancelled = true }
  }, [session])

  useEffect(() => {
    if (!session) { setDmConversations([]); return }
    let cancelled = false
    async function loadConversations() {
      const id = session.user.id
      const { data, error } = await supabase.from('dm_conversations')
        .select('id, public_id, user_one, user_two, status, requested_by, created_at')
        .or(`user_one.eq.${id},user_two.eq.${id}`)
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) { setNotice(`Could not load direct messages: ${error.message}`); return }
      const rows = await Promise.all((data || []).map(async conversation => {
        const { data: latestMessage } = await supabase.from('dm_messages')
          .select('created_at')
          .eq('conversation_id', conversation.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        return { ...conversation, last_message_at: latestMessage?.created_at || conversation.created_at }
      }))
      rows.sort((a, b) => new Date(b.last_message_at || b.created_at).getTime() - new Date(a.last_message_at || a.created_at).getTime())
      setDmConversations(rows)
      setActiveDm(current => current ? (rows.find(row => row.id === current.id) || current) : current)
    }
    loadConversations()
    const sub = supabase.channel(`dm-conversations-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_conversations' }, loadConversations)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session])

  async function refreshDmUnreadCounts() {
    if (!session?.user?.id || !dmConversations.length) {
      setDmUnreadCounts({})
      return
    }
    const userId = session.user.id
    const { data: readStates, error: readError } = await supabase.from('nexora_dm_read_states')
      .select('conversation_id, last_read_at').eq('user_id', userId)
    if (readError) {
      setNotice(`Could not load unread message states: ${readError.message}`)
      return
    }
    const readAtByConversation = Object.fromEntries((readStates || []).map(row => [row.conversation_id, row.last_read_at]))
    const counts = await Promise.all(dmConversations.map(async conversation => {
      const query = supabase.from('dm_messages').select('id', { count: 'exact', head: true })
        .eq('conversation_id', conversation.id).neq('sender_id', userId)
      const lastReadAt = readAtByConversation[conversation.id]
      const result = lastReadAt ? await query.gt('created_at', lastReadAt) : await query
      return [conversation.id, result.error ? 0 : (result.count || 0)]
    }))
    setDmUnreadCounts(Object.fromEntries(counts))
  }

  async function markDmConversationRead(conversationId) {
    if (!session?.user?.id || !conversationId) return
    const lastReadAt = new Date().toISOString()
    setDmUnreadCounts(current => ({ ...current, [conversationId]: 0 }))
    const { error } = await supabase.from('nexora_dm_read_states').upsert({
      user_id: session.user.id,
      conversation_id: conversationId,
      last_read_at: lastReadAt,
      updated_at: lastReadAt
    }, { onConflict: 'user_id,conversation_id' })
    if (error) setNotice(`Could not sync read status: ${error.message}`)
  }

  useEffect(() => {
    if (!session?.user?.id) { setDmUnreadCounts({}); return }
    refreshDmUnreadCounts()
  }, [session?.user?.id, dmConversations])

  useEffect(() => {
    if (!session?.user?.id) return
    const userId = session.user.id
    const channel = supabase.channel(`dm-unread-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, payload => {
        const message = payload.new
        if (!message?.conversation_id) return
        setDmConversations(current => current
          .map(conversation => conversation.id === message.conversation_id
            ? { ...conversation, last_message_at: message.created_at || new Date().toISOString() }
            : conversation)
          .sort((a, b) => new Date(b.last_message_at || b.created_at).getTime() - new Date(a.last_message_at || a.created_at).getTime()))
        if (message.sender_id === userId) return
        setClosedDmIds(current => {
          if (!current.has(message.conversation_id)) return current
          const next = new Set(current)
          next.delete(message.conversation_id)
          try { localStorage.setItem(`nexora:closed-dms:${userId}`, JSON.stringify([...next])) } catch {}
          return next
        })
        if (!dmConversations.some(conversation => conversation.id === message.conversation_id)) return
        const isViewingConversation = activeDm?.id === message.conversation_id && mainView === 'dm' && !document.hidden && document.hasFocus()
        if (isViewingConversation) {
          markDmConversationRead(message.conversation_id)
        } else {
          setDmUnreadCounts(current => ({
            ...current,
            [message.conversation_id]: (Number(current[message.conversation_id]) || 0) + 1
          }))
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nexora_dm_read_states', filter: `user_id=eq.${userId}` }, () => refreshDmUnreadCounts())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session?.user?.id, dmConversations, activeDm?.id, mainView])

  useEffect(() => {
    if (!session?.user?.id || !activeDm?.id || mainView !== 'dm' || document.hidden || !document.hasFocus()) return
    markDmConversationRead(activeDm.id)
  }, [session?.user?.id, activeDm?.id, mainView])

  useEffect(() => {
    const handleWindowFocus = () => {
      if (activeDm?.id && mainView === 'dm') markDmConversationRead(activeDm.id)
      else refreshDmUnreadCounts()
    }
    window.addEventListener('focus', handleWindowFocus)
    return () => window.removeEventListener('focus', handleWindowFocus)
  }, [session?.user?.id, activeDm?.id, mainView, dmConversations])

  useEffect(() => {
    const updateTaskbarUnreadCount = window.nexoraDesktop?.setUnreadCount
    if (typeof updateTaskbarUnreadCount === 'function') updateTaskbarUnreadCount(totalDmUnreadCount).catch(() => {})
  }, [totalDmUnreadCount])

  useEffect(() => {
    setDmReplyTo(null)
  }, [activeDm?.id])

  useEffect(() => {
    if (!session || !activeDm) { setDmMessages([]); return }
    let cancelled = false
    async function loadDmMessages() {
      const { data, error } = await supabase.from('dm_messages')
        .select('id, conversation_id, sender_id, content, created_at, edited_at, reply_to_id')
        .eq('conversation_id', activeDm.id).order('created_at', { ascending: true }).limit(200)
      if (cancelled) return
      if (error) { setNotice(`Could not load private messages: ${error.message}`); return }
      setDmMessages(data || [])
    }
    loadDmMessages()
    const sub = supabase.channel(`dm-messages-${activeDm.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages', filter: `conversation_id=eq.${activeDm.id}` }, payload => {
        if (!cancelled) setDmMessages(previous => previous.some(m => m.id === payload.new.id) ? previous : [...previous, payload.new])
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dm_messages', filter: `conversation_id=eq.${activeDm.id}` }, payload => {
        if (!cancelled) setDmMessages(previous => previous.map(message => message.id === payload.new.id ? { ...message, ...payload.new } : message))
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'dm_messages', filter: `conversation_id=eq.${activeDm.id}` }, payload => {
        if (!cancelled) setDmMessages(previous => previous.filter(message => message.id !== payload.old.id))
      }).subscribe()
    return () => { cancelled = true; supabase.removeChannel(sub) }
  }, [session, activeDm?.id])

  useEffect(() => {
    if (!session || !activeDm || activeDm.status !== 'accepted') {
      setDmPins([])
      return
    }
    let cancelled = false
    async function loadDmPins() {
      const { data, error } = await supabase.from('dm_message_pins')
        .select('id, message_id, conversation_id, pinned_by, created_at')
        .eq('conversation_id', activeDm.id)
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) { setNotice(`Could not load pinned messages: ${error.message}`); return }
      setDmPins(data || [])
    }
    loadDmPins()
    const pinsChannel = supabase.channel(`dm-pins-${activeDm.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_message_pins', filter: `conversation_id=eq.${activeDm.id}` }, loadDmPins)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(pinsChannel) }
  }, [session?.user?.id, activeDm?.id, activeDm?.status])

  useEffect(() => {
    if (!session || !activeDm || activeDm.status !== 'accepted') {
      setDmTypingUsers([])
      return
    }
    const typingChannel = supabase.channel(`dm-typing-${activeDm.id}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!payload?.userId || payload.userId === session.user.id) return
        if (payload.isTyping) {
          setDmTypingUsers(previous => [...previous.filter(user => user.userId !== payload.userId), { userId: payload.userId, displayName: payload.displayName || 'Someone' }])
          clearTimeout(dmTypingTimersRef.current[payload.userId])
          dmTypingTimersRef.current[payload.userId] = setTimeout(() => {
            setDmTypingUsers(previous => previous.filter(user => user.userId !== payload.userId))
          }, 3000)
        } else {
          clearTimeout(dmTypingTimersRef.current[payload.userId])
          setDmTypingUsers(previous => previous.filter(user => user.userId !== payload.userId))
        }
      })
      .subscribe()
    dmTypingChannelRef.current = typingChannel
    return () => {
      dmTypingChannelRef.current = null
      Object.values(dmTypingTimersRef.current).forEach(clearTimeout)
      dmTypingTimersRef.current = {}
      setDmTypingUsers([])
      supabase.removeChannel(typingChannel)
    }
  }, [session?.user?.id, activeDm?.id, activeDm?.status])

  useEffect(() => {
    if (!session?.user?.id) { setClosedDmIds(new Set()); setBotDmClosed(false); return }
    try {
      const savedClosedIds = JSON.parse(localStorage.getItem(`nexora:closed-dms:${session.user.id}`) || '[]')
      setClosedDmIds(new Set(Array.isArray(savedClosedIds) ? savedClosedIds : []))
      setBotDmClosed(localStorage.getItem(`nexora:bot-dm-closed:${session.user.id}`) === '1')
    } catch { setClosedDmIds(new Set()); setBotDmClosed(false) }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session?.user?.id) return
    let cancelled = false
    let conversationId = null
    setBotMessagesLoading(true)
    setBotMessages([])
    setBotConversationId(null)
    async function loadBotInbox() {
      const { data: conversation, error: conversationError } = await supabase.from('nexora_bot_conversations')
        .select('id').eq('user_id', session.user.id).maybeSingle()
      if (cancelled) return
      if (conversationError) { setNotice(`Could not load Nexora Bot: ${conversationError.message}`); setBotMessagesLoading(false); return }
      conversationId = conversation?.id || null
      setBotConversationId(conversationId)
      if (!conversationId) { setBotMessages([]); setBotMessagesLoading(false); return }
      const { data, error } = await supabase.from('nexora_bot_messages')
        .select('id, conversation_id, campaign_id, title, content, created_at')
        .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(200)
      if (cancelled) return
      if (error) setNotice(`Could not load Nexora Bot messages: ${error.message}`)
      else setBotMessages(data || [])
      setBotMessagesLoading(false)
    }
    loadBotInbox()
    const channel = supabase.channel(`nexora-bot-inbox-${session.user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nexora_bot_conversations', filter: `user_id=eq.${session.user.id}` }, payload => {
        if (cancelled || !payload.new?.id) return
        conversationId = payload.new.id
        setBotConversationId(conversationId)
        supabase.from('nexora_bot_messages')
          .select('id, conversation_id, campaign_id, title, content, created_at')
          .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(200)
          .then(({ data, error }) => {
            if (cancelled) return
            if (error) setNotice(`Could not load Nexora Bot messages: ${error.message}`)
            else if (data?.length) {
              setBotMessages(data)
              setBotDmClosed(false)
              try { localStorage.removeItem(`nexora:bot-dm-closed:${session.user.id}`) } catch {}
            }
          })
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nexora_bot_messages' }, payload => {
        if (cancelled || !conversationId || payload.new.conversation_id !== conversationId) return
        setBotMessages(previous => previous.some(message => message.id === payload.new.id) ? previous : [...previous, payload.new])
        setBotDmClosed(false)
        try { localStorage.removeItem(`nexora:bot-dm-closed:${session.user.id}`) } catch {}
      }).subscribe()
    return () => { cancelled = true; supabase.removeChannel(channel) }
  }, [session?.user?.id])

  function handleDmDraftChange(value) {
    setDmDraft(value)
    if (!session || !activeDm || !dmTypingChannelRef.current) return
    dmTypingChannelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: session.user.id, displayName: profile?.display_name || 'Someone', isTyping: Boolean(value.trim()) }
    })
  }

  async function sendFriendRequest(memberId) {
    if (!memberId || memberId === session.user.id) return
    if (blockedUsers.some(item => item.blocked_user_id === memberId)) { setNotice('Unblock this member before sending a friend request.'); return }
    const existing = friendRequests.some(r => [r.user_id, r.friend_id].includes(memberId)) || friends.includes(memberId)
    if (existing) { setNotice('You already have a friend request or friendship with this member.'); return }
    const { data, error } = await supabase.from('friend_requests')
      .insert({ user_id: session.user.id, friend_id: memberId })
      .select('id, user_id, friend_id, status, created_at')
      .single()
    if (error) setNotice(`Could not send friend request: ${error.message}`)
    else {
      setFriendRequests(previous => [data, ...previous.filter(row => row.id !== data.id)])
      setFriendSearch('')
      setNotice('Friend request sent!')
    }
  }

  async function savePrivacySettings(nextSettings) {
    if (!session || privacySettingsSaving) return
    const previous = privacySettings
    setPrivacySettings(nextSettings)
    setPrivacySettingsSaving(true)
    const { error } = await supabase.from('nexora_privacy_settings').upsert({
      user_id: session.user.id,
      friend_request_policy: nextSettings.friend_request_policy,
      dm_policy: nextSettings.dm_policy,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' })
    setPrivacySettingsSaving(false)
    if (error) {
      setPrivacySettings(previous)
      setNotice(`Could not save privacy preferences: ${error.message}`)
    } else {
      setNotice('Privacy preferences saved.')
    }
  }

  async function blockUser(memberId) {
    if (!memberId || memberId === session.user.id || blockedUsers.some(item => item.blocked_user_id === memberId)) return
    const { data, error } = await supabase.from('nexora_user_blocks')
      .insert({ blocker_id: session.user.id, blocked_user_id: memberId })
      .select('id, blocked_user_id, created_at').single()
    if (error) { setNotice(`Could not block this member: ${error.message}`); return }
    const me = session.user.id
    const [friendResult, conversationResult] = await Promise.all([
      supabase.from('friend_requests').delete().or(`and(user_id.eq.${me},friend_id.eq.${memberId}),and(user_id.eq.${memberId},friend_id.eq.${me})`),
      supabase.from('dm_conversations').delete().eq('user_one', me < memberId ? me : memberId).eq('user_two', me < memberId ? memberId : me)
    ])
    setBlockedUsers(current => [data, ...current.filter(item => item.blocked_user_id !== memberId)])
    setFriendRequests(current => current.filter(item => ![item.user_id, item.friend_id].includes(memberId)))
    setFriends(current => current.filter(id => id !== memberId))
    setDmConversations(current => current.filter(item => ![item.user_one, item.user_two].includes(memberId)))
    if (activeDm && [activeDm.user_one, activeDm.user_two].includes(memberId)) { setActiveDm(null); setDmMessages([]) }
    setBlockTargetId('')
    setSelectedProfile(null)
    if (friendResult.error || conversationResult.error) setNotice('Member blocked, but some existing conversation data could not be cleared. The database block still prevents new requests and messages.')
    else setNotice('Member blocked. Existing friendship and direct conversation were removed.')
  }

  async function unblockUser(memberId) {
    const { error } = await supabase.from('nexora_user_blocks').delete()
      .eq('blocker_id', session.user.id).eq('blocked_user_id', memberId)
    if (error) { setNotice(`Could not unblock this member: ${error.message}`); return }
    setBlockedUsers(current => current.filter(item => item.blocked_user_id !== memberId))
    setNotice('Member unblocked.')
  }

  async function respondFriendRequest(requestId, status) {
    const { error } = await supabase.from('friend_requests').update({ status, updated_at: new Date().toISOString() }).eq('id', requestId)
    if (error) setNotice(`Could not update friend request: ${error.message}`)
    else setNotice(status === 'accepted' ? 'Friend added!' : 'Request declined.')
    const { data } = await supabase.from('friend_requests').select('id, user_id, friend_id, status, created_at').or(`user_id.eq.${session.user.id},friend_id.eq.${session.user.id}`).order('created_at', { ascending: false })
    if (data) { setFriendRequests(data.filter(row => row.status === 'pending')); setFriends([...new Set(data.filter(row => row.status === 'accepted').map(row => row.user_id === session.user.id ? row.friend_id : row.user_id))]) }
  }

  async function togglePinnedFriend(memberId) {
    if (!memberId || !friends.includes(memberId)) {
      setNotice('You can only pin someone who is already your friend.')
      return
    }
    const isPinned = pinnedFriends.some(item => item.friend_id === memberId)
    const result = isPinned
      ? await supabase.from('nexora_friend_pins').delete().eq('user_id', session.user.id).eq('friend_id', memberId)
      : await supabase.from('nexora_friend_pins').upsert({ user_id: session.user.id, friend_id: memberId, pinned_at: new Date().toISOString() }, { onConflict: 'user_id,friend_id' })
    if (result.error) {
      setNotice(`Could not ${isPinned ? 'unpin' : 'pin'} friend: ${result.error.message}`)
      return
    }
    setPinnedFriends(current => isPinned
      ? current.filter(item => item.friend_id !== memberId)
      : [...current.filter(item => item.friend_id !== memberId), { friend_id: memberId, pinned_at: new Date().toISOString() }])
  }

  async function toggleFavoriteFriend(memberId) {
    if (!memberId || !friends.includes(memberId)) return
    const isFavorite = favoriteFriendIds.includes(memberId)
    const result = isFavorite
      ? await supabase.from('nexora_friend_favorites').delete().eq('user_id', session.user.id).eq('friend_id', memberId)
      : await supabase.from('nexora_friend_favorites').insert({ user_id: session.user.id, friend_id: memberId })
    if (result.error) {
      setNotice(`Could not update favorite: ${result.error.message}`)
      return
    }
    setFavoriteFriendIds(current => isFavorite ? current.filter(id => id !== memberId) : [...new Set([...current, memberId])])
  }

  async function unfriendMember(memberId) {
    if (!memberId || memberId === session.user.id) return
    const { error } = await supabase.from('friend_requests')
      .delete()
      .eq('status', 'accepted')
      .or(`and(user_id.eq.${session.user.id},friend_id.eq.${memberId}),and(user_id.eq.${memberId},friend_id.eq.${session.user.id})`)
    if (error) {
      setNotice(`Could not unfriend this member: ${error.message}`)
      return
    }
    setFriends(previous => previous.filter(id => id !== memberId))
    setFriendRequests(previous => previous.filter(row => !(
      row.status === 'accepted' && [row.user_id, row.friend_id].includes(memberId)
    )))
    setSelectedProfile(null)
    setNotice('Friend removed.')
  }

  async function openDirectMessage(memberId) {
    if (!memberId || memberId === session.user.id) return
    if (blockedUsers.some(item => item.blocked_user_id === memberId)) { setNotice('Unblock this member before opening a conversation.'); return }
    const me = session.user.id
    const user_one = me < memberId ? me : memberId
    const user_two = me < memberId ? memberId : me
    let conversation = dmConversations.find(c => c.user_one === user_one && c.user_two === user_two)
    if (!conversation) {
      const isFriend = friends.includes(memberId)
      const payload = { user_one, user_two, status: isFriend ? 'accepted' : 'pending', requested_by: isFriend ? null : me }
      const { data, error } = await supabase.from('dm_conversations').insert(payload).select().single()
      if (error) {
        const retry = await supabase.from('dm_conversations').select('id, public_id, user_one, user_two, status, requested_by, created_at').eq('user_one', user_one).eq('user_two', user_two).maybeSingle()
        if (retry.error || !retry.data) { setNotice(`Could not open conversation: ${error.message}`); return }
        conversation = retry.data
      } else conversation = data
      setDmConversations(previous => previous.some(c => c.id === conversation.id) ? previous : [conversation, ...previous])
    }
    // Opening a conversation manually should undo the local Close DM hide state.
    // This lets the conversation reappear in the DM list even if it was closed earlier.
    setClosedDmIds(current => {
      if (!current.has(conversation.id)) return current
      const next = new Set(current)
      next.delete(conversation.id)
      try { localStorage.setItem('nexora:closed-dms:' + me, JSON.stringify([...next])) } catch {}
      return next
    })
    setDmTab(conversation.status === 'pending' && conversation.requested_by !== me ? 'requests' : 'messages')
    setActiveDm(conversation)
    setSelectedProfile(null)
    setMainView('dm')
  }

  async function acceptMessageRequest(conversation) {
    const { data, error } = await supabase.from('dm_conversations')
      .update({ status: 'accepted' }).eq('id', conversation.id)
      .eq('status', 'pending').select('id, public_id, user_one, user_two, status, requested_by, created_at').single()
    if (error) { setNotice(`Could not accept message request: ${error.message}`); return }
    setDmConversations(previous => previous.map(item => item.id === data.id ? data : item))
    setActiveDm(data)
    setDmTab('messages')
    setNotice('Message request accepted! You can now chat normally.')
  }

  async function declineMessageRequest(conversation) {
    const { error } = await supabase.from('dm_conversations').delete().eq('id', conversation.id).eq('status', 'pending')
    if (error) { setNotice(`Could not decline message request: ${error.message}`); return }
    setDmConversations(previous => previous.filter(item => item.id !== conversation.id))
    if (activeDm?.id === conversation.id) setActiveDm(null)
    setNotice('Message request declined.')
  }

  function reactionKey(kind, id) { return `${kind}:${id}` }

  async function refreshReactions() {
    const channelIds = messagesRef.current.map(message => message.id).filter(Boolean)
    const dmIds = dmMessagesRef.current.map(message => message.id).filter(Boolean)
    const [channelRows, dmRows] = await Promise.all([
      channelIds.length ? supabase.from('message_reactions').select('id, message_id, dm_message_id, user_id, emoji').in('message_id', channelIds) : Promise.resolve({ data: [] }),
      dmIds.length ? supabase.from('message_reactions').select('id, message_id, dm_message_id, user_id, emoji').in('dm_message_id', dmIds) : Promise.resolve({ data: [] })
    ])
    if (channelRows.error || dmRows.error) return
    const grouped = {}
    ;[...(channelRows.data || []), ...(dmRows.data || [])].forEach(row => {
      const key = row.message_id ? reactionKey('channel', row.message_id) : reactionKey('dm', row.dm_message_id)
      grouped[key] ||= []
      grouped[key].push(row)
    })
    setMessageReactions(grouped)
  }

  useEffect(() => { if (session) refreshReactions() }, [session?.user?.id, messages, dmMessages])

  useEffect(() => {
    if (!session?.user?.id) return
    const sub = supabase.channel('nexora-message-reactions')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, () => refreshReactions())
      .subscribe()
    return () => { supabase.removeChannel(sub) }
  }, [session?.user?.id])

  async function toggleReaction(messageId, emoji, kind) {
    const key = reactionKey(kind, messageId)
    const existing = (messageReactions[key] || []).find(row => row.user_id === session.user.id && row.emoji === emoji)
    const query = supabase.from('message_reactions')
    const result = existing
      ? await query.delete().eq('id', existing.id)
      : await query.insert({ [kind === 'channel' ? 'message_id' : 'dm_message_id']: messageId, user_id: session.user.id, emoji })
    if (result.error) setNotice(`Reaction could not be saved: ${result.error.message}`)
    else refreshReactions()
  }

  function renderReactions(messageId, kind) {
    const rows = messageReactions[reactionKey(kind, messageId)] || []
    const grouped = Object.values(rows.reduce((acc, row) => {
      acc[row.emoji] ||= { emoji: row.emoji, count: 0, mine: false, userIds: [] }
      acc[row.emoji].count += 1
      acc[row.emoji].userIds.push(row.user_id)
      if (row.user_id === session.user.id) acc[row.emoji].mine = true
      return acc
    }, {}))
    return <div className="nexora-reaction-row">
      {grouped.map(item => {
        const reactorNames = item.userIds.map(userId => {
          if (userId === session.user.id) return 'me'
          const reactor = allMembers.find(member => member.id === userId)
          return reactor?.display_name || 'Nexora member'
        })
        const tooltip = [...new Set(reactorNames)].join(', ')
        const customAsset = item.emoji.startsWith('CUSTOM_EMOJI:') ? communityAssets.find(asset => asset.id === item.emoji.slice(13) && asset.kind === 'emoji') : null
        return <button key={item.emoji} className={`nexora-reaction-chip ${item.mine ? 'mine' : ''}`} title={tooltip} aria-label={`${customAsset?.name || item.emoji}, ${item.count} reactions. Reacted by ${tooltip}`} onClick={() => toggleReaction(messageId, item.emoji, kind)}>{customAsset ? <img className="nexora-reaction-custom-emoji" src={customAsset.image_url} alt={customAsset.name}/> : item.emoji} <span>{item.count}</span></button>
      })}
      <button className="nexora-add-reaction" title="Add reaction" onClick={() => { setEmojiPicker(emojiPicker === `${kind}:${messageId}` ? '' : `${kind}:${messageId}`); setEmojiSearch('') }}>＋</button>
      {emojiPicker === `${kind}:${messageId}` && <div className="nexora-emoji-popover nexora-reaction-emoji-picker">
        <input className="nexora-emoji-search" value={emojiSearch} onChange={event => setEmojiSearch(event.target.value)} placeholder="Search emojis…"/>
        <div className="nexora-community-emoji-grid">{emojiChoices.filter(emoji => !emojiSearch || emoji.includes(emojiSearch)).map(emoji => <button type="button" key={emoji} title={emoji} onClick={() => { toggleReaction(messageId, emoji, kind); setEmojiPicker('') }}>{emoji}</button>)}</div>
        {communities.map(community => {
          const serverEmojis = communityAssets.filter(asset => asset.kind === 'emoji' && asset.community_id === community.id && (!emojiSearch || asset.name.toLowerCase().includes(emojiSearch.toLowerCase())))
          if (!serverEmojis.length) return null
          return <section className="nexora-emoji-server-section" key={community.id}>
            <div className="nexora-emoji-server-heading"><span className="nexora-emoji-server-icon">{community.icon_url ? <img src={community.icon_url} alt=""/> : (community.name || 'S').slice(0, 1).toUpperCase()}</span><strong>{community.name || 'Server'}</strong></div>
            <div className="nexora-community-emoji-grid">{serverEmojis.map(asset => <button type="button" key={asset.id} title={`:${asset.name}:`} onClick={() => { toggleReaction(messageId, `CUSTOM_EMOJI:${asset.id}`, kind); setEmojiPicker('') }}><img src={asset.image_url} alt={asset.name}/></button>)}</div>
          </section>
        })}
      </div>}
    </div>
  }

  async function searchGifs(query) {
    const apiKey = import.meta.env.VITE_GIPHY_API_KEY
    const searchTerm = query.trim()
    setGifError('')
    if (!apiKey) {
      setGifResults([])
      setGifError('GIF search is not configured. Add VITE_GIPHY_API_KEY to your local .env file, then restart Nexora.')
      return
    }
    if (!searchTerm) {
      setGifResults([])
      setGifError('Type something to search for GIFs.')
      return
    }
    setGifLoading(true)
    setGifResults([])
    try {
      const params = new URLSearchParams({ api_key: apiKey, q: searchTerm, limit: '18', rating: 'g', lang: 'en' })
      const response = await fetch(`https://api.giphy.com/v1/gifs/search?${params.toString()}`)
      if (!response.ok) {
        const detail = response.status === 401 || response.status === 403
          ? 'GIPHY rejected the API key. Check that VITE_GIPHY_API_KEY is valid.'
          : `GIPHY returned ${response.status}. Please try again.`
        throw new Error(detail)
      }
      const data = await response.json()
      const results = (data.data || []).map(item => ({
        id: item.id,
        url: item.images?.original?.url || item.images?.fixed_height?.url,
        preview: item.images?.fixed_height_small?.url || item.images?.fixed_height?.url
      })).filter(item => item.url && item.preview)
      setGifResults(results)
      if (!results.length) setGifError('No GIFs found. Try a different search.')
    } catch (error) {
      setGifError(error.message || 'Could not search GIFs. Please try again.')
    } finally {
      setGifLoading(false)
    }
  }

  async function sendGif(url, kind) {
    if (kind === 'channel') {
      if (!activeChannel) return
      setBusy(true)
      const payload = { channel_id: activeChannel, user_id: session.user.id, content: `GIF:${url}` }
      if (channelReplyTo?.id) payload.reply_to_id = channelReplyTo.id
      const { error } = await supabase.from('messages').insert(payload)
      if (error) setNotice(`GIF not sent: ${error.message}`)
      else setChannelReplyTo(null)
      setBusy(false)
    } else {
      if (!activeDm || activeDm.status !== 'accepted') return
      setDmBusy(true)
      const payload = { conversation_id: activeDm.id, sender_id: session.user.id, content: `GIF:${url}` }
      if (activeDm.status === 'accepted' && dmReplyTo?.id) payload.reply_to_id = dmReplyTo.id
      const { data, error } = await supabase.from('dm_messages').insert(payload).select('id, conversation_id, sender_id, content, created_at, reply_to_id').single()
      if (error) setNotice(`GIF not sent: ${error.message}`)
      else {
        setDmReplyTo(null)
        if (data) setDmMessages(previous => previous.some(message => message.id === data.id) ? previous : [...previous, data])
      }
      setDmBusy(false)
    }
    setGifPicker(''); setGifQuery(''); setGifResults([])
  }

  async function acknowledgeGlobalWarning(warning) {
    if (!warning?.id || warningAcknowledgingId) return
    setWarningAcknowledgingId(warning.id)
    const { data, error } = await supabase.rpc('nexora_mark_warning_delivered', { _warning_id: warning.id })
    if (error || data !== true) {
      setNotice(error ? `Could not acknowledge warning: ${error.message}` : 'This warning could not be acknowledged. Please try again.')
      setWarningAcknowledgingId('')
      return
    }
    const remainingWarnings = pendingGlobalWarnings.filter(item => item.id !== warning.id)
    setPendingGlobalWarnings(remainingWarnings)
    if (remainingWarnings.length === 0) setMainView('friends')
    setWarningAcknowledgingId('')
  }

  async function handleServerInviteGoToServer(invite) {
    if (!invite?.community_id || !session?.user?.id) return
    const existingCommunity = communities.find(community => community.id === invite.community_id)
    if (existingCommunity) {
      setActiveCommunityId(existingCommunity.id)
      setHomeMode(false)
      setMainView('channels')
      setCommunityModal(false)
      setInviteInput('')
      return
    }
    const { data: membership, error: membershipError } = await supabase
      .from('community_members')
      .select('community_id')
      .eq('community_id', invite.community_id)
      .eq('user_id', session.user.id)
      .maybeSingle()
    if (!membershipError && membership) {
      const { data: community } = await supabase
        .from('communities')
        .select('id, name, owner_id, created_at, description, icon_url, banner_url')
        .eq('id', invite.community_id)
        .maybeSingle()
      if (community) {
        setCommunities(current => current.some(item => item.id === community.id) ? current : [...current, community])
        setActiveCommunityId(community.id)
        setHomeMode(false)
        setMainView('channels')
        setCommunityModal(false)
        setInviteInput('')
        return
      }
    }
    setInviteInput('nexora://invite/' + invite.code)
    setCommunityMode('join')
    setCommunityModal(true)
  }

  async function saveMessageReminder() {
    if (!messageReminderTarget || !messageReminderAt || messageReminderSaving) return
    const remindAt = new Date(messageReminderAt)
    if (!Number.isFinite(remindAt.getTime()) || remindAt.getTime() <= Date.now()) {
      setNotice('Choose a reminder time in the future.')
      return
    }
    setMessageReminderSaving(true)
    const target = messageReminderTarget
    const payload = {
      user_id: session.user.id,
      message_id: target.message.id,
      conversation_type: target.type,
      conversation_id: target.type === 'dm' ? activeDm?.id || null : activeChannel,
      message_content: String(target.message.content || '').slice(0, 1000),
      remind_at: remindAt.toISOString()
    }
    const { error } = await supabase.from('nexora_message_reminders').insert(payload)
    setMessageReminderSaving(false)
    if (error) { setNotice('Could not create reminder: ' + error.message); return }
    setMessageReminderTarget(null)
    setMessageReminderAt('')
    setNotice('Reminder created.')
  }

  function renderMessageContent(content) {
    if (content?.startsWith('GIF:')) return <img className="nexora-message-gif" src={content.slice(4)} alt="GIF" loading="lazy" />
    if (content?.startsWith('STICKER:')) {
      const sticker = communityAssets.find(asset => asset.id === content.slice(8) && asset.kind === 'sticker')
      return sticker ? <img className="nexora-message-sticker" src={sticker.image_url} alt={sticker.name || 'Community sticker'} loading="lazy" /> : <span className="nexora-sticker-unavailable">Sticker unavailable</span>
    }
    if (content?.startsWith('NEXORA_SERVER_INVITE:')) {
      try {
        const invite = JSON.parse(content.slice('NEXORA_SERVER_INVITE:'.length))
        return <NexoraServerInviteCard invite={invite} onJoin={() => handleServerInviteGoToServer(invite)} />
      } catch { return <span>Server invitation unavailable</span> }
    }
    return <FormattedMessage content={content || ''} members={allMembers} customEmojis={communityAssets.filter(asset => asset.kind === 'emoji')} onMentionClick={(member, event) => openMemberProfilePreview(member, event, true)} onMentionContextMenu={(member, event) => openMemberContextMenu(member, event, true)} onInviteClick={code => { setInviteInput('nexora://invite/' + code); setCommunityMode('join'); setCommunityModal(true) }} />
  }

  async function uploadCommunityAsset(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !activeCommunityId || communityAssetUploading) return
    if (!canManageCommunityAssets) {
      setNotice('Only the server owner, a Nexora Admin, or a member with Manage Server permission can add community emojis and stickers.')
      return
    }
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setNotice('Choose a PNG, JPG, WebP or GIF image.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setNotice('Community emojis and stickers must be 2 MB or smaller.')
      return
    }
    const rawName = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)
    const name = rawName || (communityAssetUploadKind === 'emoji' ? 'emoji' : 'sticker')
    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'image/gif' ? 'gif' : 'jpg'
    const assetId = crypto.randomUUID()
    const path = `${activeCommunityId}/${session.user.id}/${assetId}.${extension}`
    setCommunityAssetUploading(true)
    try {
      const { error: uploadError } = await supabase.storage.from('community-assets').upload(path, file, { contentType: file.type, cacheControl: '3600', upsert: false })
      if (uploadError) throw uploadError
      const { data: publicData } = supabase.storage.from('community-assets').getPublicUrl(path)
      const { data, error } = await supabase.from('community_assets').insert({ id: assetId, community_id: activeCommunityId, created_by: session.user.id, name, kind: communityAssetUploadKind, image_url: publicData.publicUrl }).select('id, community_id, created_by, name, kind, image_url, created_at').single()
      if (error) {
        await supabase.storage.from('community-assets').remove([path])
        throw error
      }
      setCommunityAssets(current => [...current, data])
      setNotice(communityAssetUploadKind === 'emoji' ? 'Custom emoji added!' : 'Sticker added!')
    } catch (error) {
      setNotice(`Could not upload community asset: ${error.message || 'Unknown error'}`)
    } finally {
      setCommunityAssetUploading(false)
    }
  }

  async function importCommunityAssetArchive(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !activeCommunityId || communityAssetUploading) return
    if (!canManageCommunityAssets) {
      setNotice('Only the server owner, a Nexora Admin, or a member with Manage Server permission can import community assets.')
      return
    }
    setCommunityAssetUploading(true)
    let importedCount = 0
    try {
      const assets = await extractCommunityAssetArchive(file, communityAssetUploadKind)
      if (!assets.length) throw new Error('No supported images were found. Use PNG, JPG, WebP or GIF files.')
      const existingNames = new Set(communityAssets.map(asset => `${asset.kind}:${asset.name}`))
      for (let index = 0; index < assets.length; index += 1) {
        const asset = assets[index]
        const baseName = asset.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || (asset.kind === 'emoji' ? 'emoji' : 'sticker')
        let name = baseName
        let suffix = 2
        while (existingNames.has(`${asset.kind}:${name}`)) {
          const ending = `-${suffix}`
          name = `${baseName.slice(0, 32 - ending.length)}${ending}`
          suffix += 1
        }
        existingNames.add(`${asset.kind}:${name}`)
        const assetId = crypto.randomUUID()
        const extension = asset.file.type === 'image/png' ? 'png' : asset.file.type === 'image/webp' ? 'webp' : asset.file.type === 'image/gif' ? 'gif' : 'jpg'
        const path = `${activeCommunityId}/${session.user.id}/${assetId}.${extension}`
        const { error: uploadError } = await supabase.storage.from('community-assets').upload(path, asset.file, { contentType: asset.file.type, cacheControl: '3600', upsert: false })
        if (uploadError) throw uploadError
        const { data: publicData } = supabase.storage.from('community-assets').getPublicUrl(path)
        const { data, error } = await supabase.from('community_assets').insert({
          id: assetId,
          community_id: activeCommunityId,
          created_by: session.user.id,
          name,
          kind: asset.kind,
          image_url: publicData.publicUrl
        }).select('id, community_id, created_by, name, kind, image_url, created_at').single()
        if (error) {
          await supabase.storage.from('community-assets').remove([path])
          throw error
        }
        importedCount += 1
        setCommunityAssets(current => [...current, data])
      }
      setNotice(`Imported ${importedCount} community assets successfully!`)
    } catch (error) {
      setNotice(importedCount
        ? `Imported ${importedCount} assets before stopping: ${error.message || 'Unknown error'}`
        : `Could not import RAR archive: ${error.message || 'Unknown error'}`)
    } finally {
      setCommunityAssetUploading(false)
    }
  }

  function renderEmojiGifTools(kind) {
    return <>
      <button type="button" title="Choose emoji" onClick={() => { setEmojiPicker(emojiPicker === `composer:${kind}` ? '' : `composer:${kind}`); setGifPicker('') }}><Smile size={19}/></button>
      <button type="button" title="Search GIFs" onClick={() => { setGifPicker(gifPicker === kind ? '' : kind); setEmojiPicker(''); setGifQuery(''); setGifResults([]); setGifError('') }}>GIF</button>
      {emojiPicker === `composer:${kind}` && <div className="nexora-composer-emoji-popover nexora-community-emoji-picker">
        <input className="nexora-emoji-search" value={emojiSearch} onChange={event => setEmojiSearch(event.target.value)} placeholder="Search emojis and stickers…"/>
        <div className="nexora-community-emoji-grid">{emojiChoices.filter(emoji => !emojiSearch || emoji.includes(emojiSearch)).map(emoji => <button type="button" key={emoji} onClick={() => { kind === 'channel' ? setDraft(value => value + emoji) : setDmDraft(value => value + emoji); setEmojiPicker('') }}>{emoji}</button>)}</div>
        {communities.map(community => {
          const serverEmojis = communityAssets.filter(asset => asset.kind === 'emoji' && asset.community_id === community.id && (!emojiSearch || asset.name.toLowerCase().includes(emojiSearch.toLowerCase())))
          if (!serverEmojis.length) return null
          return <section className="nexora-emoji-server-section" key={community.id}>
            <div className="nexora-emoji-server-heading"><span className="nexora-emoji-server-icon">{community.icon_url ? <img src={community.icon_url} alt=""/> : (community.name || 'S').slice(0, 1).toUpperCase()}</span><strong>{community.name || 'Server'}</strong></div>
            <div className="nexora-community-emoji-grid">{serverEmojis.map(asset => <button type="button" key={asset.id} title={`:${asset.name}:`} onClick={() => { kind === 'channel' ? setDraft(value => value + `<:nexora:${asset.id}:>`) : setDmDraft(value => value + `<:nexora:${asset.id}:>`); setEmojiPicker('') }}><img src={asset.image_url} alt={asset.name}/></button>)}</div>
          </section>
        })}
        {kind === 'channel' && activeCommunityId && communityAssets.some(asset => asset.kind === 'sticker' && asset.community_id === activeCommunityId) && <><div className="nexora-community-assets-heading">STICKERS FROM THIS SERVER</div><div className="nexora-community-sticker-grid">{communityAssets.filter(asset => asset.kind === 'sticker' && asset.community_id === activeCommunityId && (!emojiSearch || asset.name.toLowerCase().includes(emojiSearch.toLowerCase()))).map(asset => <button type="button" key={asset.id} title={asset.name} onClick={() => { setDraft(`STICKER:${asset.id}`); setEmojiPicker('') }}><img src={asset.image_url} alt={asset.name}/></button>)}</div></>}
        {kind === 'channel' && activeCommunityId && canManageCommunityAssets && <><div className="nexora-community-asset-actions"><button type="button" onClick={() => { setCommunityAssetUploadKind('emoji'); communityAssetInputRef.current?.click() }}>＋ Add emoji</button><button type="button" onClick={() => { setCommunityAssetUploadKind('sticker'); communityAssetInputRef.current?.click() }}>＋ Add sticker</button><button type="button" onClick={() => communityAssetArchiveInputRef.current?.click()}>＋ Import RAR</button><input ref={communityAssetInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={uploadCommunityAsset}/><input ref={communityAssetArchiveInputRef} type="file" accept=".rar,application/vnd.rar,application/x-rar-compressed" hidden onChange={importCommunityAssetArchive}/></div><small className="nexora-community-assets-hint">PNG, JPG, WebP or animated GIF · up to 2 MB each.</small>{communityAssetUploading && <small className="nexora-community-assets-hint">Uploading…</small>}</>}
      </div>}
      {gifPicker === kind && <div className="nexora-gif-picker"><div className="nexora-gif-search"><input value={gifQuery} onChange={event => setGifQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); searchGifs(gifQuery) } }} placeholder="Search GIFs…"/><button type="button" onClick={() => searchGifs(gifQuery)} disabled={gifLoading}>{gifLoading ? 'Searching…' : 'Search'}</button></div>{gifLoading && <p className="nexora-gif-feedback">Searching GIPHY…</p>}{!gifLoading && gifError && <p className="nexora-gif-feedback is-error">{gifError}</p>}{!gifLoading && !gifError && !gifResults.length && <p className="nexora-gif-feedback">Search for a GIF to get started.</p>}<div className="nexora-gif-grid">{gifResults.map(gif => <button type="button" key={gif.id} onClick={() => sendGif(gif.url, kind)}><img src={gif.preview} alt="GIF result" loading="lazy"/></button>)}</div><div className="nexora-gif-attribution">Powered by <strong>GIPHY</strong></div></div>}
    </>
  }

  async function sendProfilePreviewMessage(event) {
    event.preventDefault()
    const content = profileDmDraft.trim()
    const memberId = selectedProfile?.id
    if (!content || !memberId || memberId === session.user.id || profileDmBusy) return
    setProfileDmBusy(true)
    const me = session.user.id
    const user_one = me < memberId ? me : memberId
    const user_two = me < memberId ? memberId : me
    let conversation = dmConversations.find(item => item.user_one === user_one && item.user_two === user_two)
    let createdConversation = false
    if (!conversation) {
      const isFriend = friends.includes(memberId)
      const payload = { user_one, user_two, status: isFriend ? 'accepted' : 'pending', requested_by: isFriend ? null : me }
      const { data, error } = await supabase.from('dm_conversations').insert(payload).select().single()
      if (error) {
        const retry = await supabase.from('dm_conversations').select('id, public_id, user_one, user_two, status, requested_by, created_at')
          .eq('user_one', user_one).eq('user_two', user_two).maybeSingle()
        if (retry.error || !retry.data) {
          setNotice(`Could not open conversation: ${error.message}`)
          setProfileDmBusy(false)
          return
        }
        conversation = retry.data
      } else {
        conversation = data
        createdConversation = true
      }
      setDmConversations(previous => previous.some(item => item.id === conversation.id) ? previous : [conversation, ...previous])
    }
    if (conversation.status === 'pending' && conversation.requested_by !== me) {
      setNotice('Accept this message request before replying.')
      setProfileDmBusy(false)
      return
    }
    if (conversation.status === 'pending' && !createdConversation) {
      setNotice('Your message request has already been sent. Wait for them to accept.')
      setProfileDmBusy(false)
      return
    }
    const { error } = await supabase.from('dm_messages').insert({
      conversation_id: conversation.id,
      sender_id: me,
      content
    })
    if (error) setNotice(`Private message not sent: ${error.message}`)
    else {
      setProfileDmDraft('')
      setNotice('Message sent.')
      refreshMemberProgress()
    }
    setProfileDmBusy(false)
  }

  async function getServerInviteCounts(communityId) {
    const { data: memberships, error } = await supabase
      .from('community_members')
      .select('user_id')
      .eq('community_id', communityId)
    if (error) throw error
    const memberIds = [...new Set((memberships || []).map(member => member.user_id).filter(Boolean))]
    const onlineUserIds = new Set((onlineMembers || []).map(member => member.user_id).filter(Boolean))
    return {
      member_count: memberIds.length,
      online_count: memberIds.filter(userId => onlineUserIds.has(userId)).length
    }
  }

  async function sendDirectMessage(event) {
    event.preventDefault()
    const content = dmDraft.trim()
    if (!content || !activeDm || dmBusy) return
    const isPendingOutgoing = activeDm.status === 'pending' && activeDm.requested_by === session.user.id
    if (activeDm.status === 'pending' && !isPendingOutgoing) { setNotice('Accept this message request before replying.'); return }
    if (isPendingOutgoing && dmMessages.length > 0) { setNotice('Your message request has already been sent. Wait for them to accept.'); return }
    setDmBusy(true)
    let messageContent = content
    const inviteMatch = content.match(/nexora:\/\/invite\/([a-f0-9]{32})/i)
    if (inviteMatch && activeCommunityId && activeCommunity) {
      const inviteCode = inviteMatch[1]
      const { data: availableInvites } = await supabase.rpc('nexora_list_community_invites', { _community_id: activeCommunityId })
      const matchingInvite = (availableInvites || []).find(invite => String(invite.code || '').toLowerCase() === inviteCode.toLowerCase())
      if (matchingInvite) {
        try {
          const counts = await getServerInviteCounts(activeCommunityId)
          const invitePayload = {
            version: 1,
            code: inviteCode,
            community_id: activeCommunityId,
            name: activeCommunity.name || 'Nexora Server',
            icon_url: activeCommunity.icon_url || '',
            banner_url: activeCommunity.banner_url || '',
            ...counts,
            created_at: activeCommunity.created_at || null
          }
          messageContent = 'NEXORA_SERVER_INVITE:' + JSON.stringify(invitePayload)
        } catch (countError) {
          setNotice('Could not load server invite statistics: ' + countError.message)
          setDmBusy(false)
          return
        }
      }
    }
    const payload = { conversation_id: activeDm.id, sender_id: session.user.id, content: messageContent }
    if (activeDm.status === 'accepted' && dmReplyTo?.id) payload.reply_to_id = dmReplyTo.id
    const { data, error } = await supabase.from('dm_messages').insert(payload)
      .select('id, conversation_id, sender_id, content, created_at, edited_at, reply_to_id').single()
    if (error) setNotice(`Private message not sent: ${error.message}`)
    else {
      setDmDraft('')
      setDmReplyTo(null)
      handleDmDraftChange('')
      if (data) setDmMessages(previous => previous.some(message => message.id === data.id) ? previous : [...previous, data])
      refreshMemberProgress()
    }
    setDmBusy(false)
  }

  async function saveDmMessageEdit(message) {
    const content = dmEditDraft.trim()
    if (!content || !message || message.sender_id !== session.user.id) return
    const editedAt = new Date().toISOString()
    const { error } = await supabase.from('dm_messages')
      .update({ content, edited_at: editedAt })
      .eq('id', message.id)
      .eq('sender_id', session.user.id)
    if (error) { setNotice(`Could not edit message: ${error.message}`); return }
    setDmMessages(previous => previous.map(item => item.id === message.id ? { ...item, content, edited_at: editedAt } : item))
    setDmEditingId('')
    setDmEditDraft('')
  }

  async function deleteDmMessage(message) {
    if (!message || message.sender_id !== session.user.id) return
    const { data: deletedRows, error } = await supabase.from('dm_messages')
      .delete()
      .eq('id', message.id)
      .eq('sender_id', session.user.id)
      .select('id')
    if (error) { setNotice(`Could not delete message: ${error.message}`); return }
    if (!deletedRows?.some(row => row.id === message.id)) {
      setNotice('Message was not deleted. Check your DM permissions or delete policy.')
      return
    }
    setDmMessages(previous => previous.filter(item => item.id !== message.id))
    setDmPins(previous => previous.filter(pin => pin.message_id !== message.id))
    if (dmReplyTo?.id === message.id) setDmReplyTo(null)
    setDmMenuMessageId('')
  }

  async function toggleDmPin(message) {
    if (!message || !activeDm || activeDm.status !== 'accepted') return
    const existing = dmPins.find(pin => pin.message_id === message.id)
    const result = existing
      ? await supabase.from('dm_message_pins').delete().eq('id', existing.id)
      : await supabase.from('dm_message_pins').insert({
          message_id: message.id,
          conversation_id: activeDm.id,
          pinned_by: session.user.id
        }).select('id, message_id, conversation_id, pinned_by, created_at').single()
    if (result.error) { setNotice(`Could not ${existing ? 'unpin' : 'pin'} message: ${result.error.message}`); return }
    if (existing) setDmPins(previous => previous.filter(pin => pin.id !== existing.id))
    else if (result.data) setDmPins(previous => [result.data, ...previous.filter(pin => pin.id !== result.data.id)])
    setDmMenuMessageId('')
  }

  // The desktop bridge exists only in Electron; normal browsers remain unaffected.
  useEffect(() => {
    let active = true
    const desktop = window.nexoraDesktop
    if (!desktop?.getGameActivity || !desktop?.onGameActivity) {
      setGameActivity(null)
      return undefined
    }
    const normalizeActivity = activity => {
      if (!activity?.name) return null
      const startedAt = Number(activity.startedAt)
      return {
        name: String(activity.name),
        startedAt: Number.isFinite(startedAt) && startedAt > 0 ? startedAt : null,
        artworkUrl: typeof activity.artworkUrl === 'string' && activity.artworkUrl.startsWith('https://')
          ? activity.artworkUrl
          : null
      }
    }
    const unsubscribe = desktop.onGameActivity(activity => {
      if (active) setGameActivity(normalizeActivity(activity))
    })
    desktop.getGameActivity().then(activity => {
      if (active) setGameActivity(normalizeActivity(activity))
    }).catch(() => {})
    return () => {
      active = false
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [])

  // Automatically switch Online users to Idle after ten minutes without interaction.
  // Explicit Idle, DND, and Invisible selections are never overridden.
  useEffect(() => {
    if (!session?.user?.id || normalizePresenceStatus(profile?.status) !== 'online') {
      setAutomaticallyIdle(false)
      return undefined
    }
    let idleTimer = null
    const resetIdleTimer = () => {
      setAutomaticallyIdle(false)
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => setAutomaticallyIdle(true), 10 * 60 * 1000)
    }
    const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']
    activityEvents.forEach(eventName => window.addEventListener(eventName, resetIdleTimer, { passive: true }))
    window.addEventListener('focus', resetIdleTimer)
    document.addEventListener('visibilitychange', resetIdleTimer)
    resetIdleTimer()
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      activityEvents.forEach(eventName => window.removeEventListener(eventName, resetIdleTimer))
      window.removeEventListener('focus', resetIdleTimer)
      document.removeEventListener('visibilitychange', resetIdleTimer)
    }
  }, [session?.user?.id, profile?.status])

  // Supabase Presence broadcasts who is currently connected to Nexora.
  useEffect(() => {
    if (!session || !profile?.id) { setOnlineMembers([]); setOnlinePresenceReady(false); onlinePresenceChannelRef.current = null; return }
    let cancelled = false
    setOnlinePresenceReady(false)
    const presenceChannel = supabase.channel('nexora-online-members', {
      config: { presence: { key: session.user.id } }
    })
    onlinePresenceChannelRef.current = presenceChannel

    const syncMembers = () => {
      if (cancelled) return
      const state = presenceChannel.presenceState()
      const unique = new Map()
      Object.values(state).flat().forEach(member => {
        if (member.user_id) unique.set(member.user_id, member)
      })
      setOnlineMembers([...unique.values()].sort((a, b) =>
        (a.display_name || '').localeCompare(b.display_name || '')
      ))
    }

    presenceChannel
      .on('presence', { event: 'sync' }, syncMembers)
      .on('presence', { event: 'join' }, syncMembers)
      .on('presence', { event: 'leave' }, syncMembers)
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          if (normalizePresenceStatus(profile?.status) !== 'invisible') {
            await presenceChannel.track({
              user_id: session.user.id,
              display_name: profile?.display_name || session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Nexora user',
              avatar_url: profile?.avatar_url || null,
              status: normalizePresenceStatus(profile?.status),
              online_at: new Date().toISOString(),
              game_activity: null
            })
          }
          setOnlinePresenceReady(true)
          syncMembers()
        }
      })

    return () => {
      cancelled = true
      setOnlinePresenceReady(false)
      if (onlinePresenceChannelRef.current === presenceChannel) onlinePresenceChannelRef.current = null
      supabase.removeChannel(presenceChannel)
    }
  }, [session, profile?.id, profile?.display_name, profile?.avatar_url])

  useEffect(() => {
    const channel = onlinePresenceChannelRef.current
    if (!onlinePresenceReady || !channel || !session?.user?.id) return
    const presenceStatus = normalizePresenceStatus(profile?.status) === 'online' && automaticallyIdle ? 'idle' : normalizePresenceStatus(profile?.status)
    if (presenceStatus === 'invisible') {
      channel.untrack().catch(() => {})
      return
    }
    channel.track({
      user_id: session.user.id,
      display_name: profile?.display_name || session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Nexora user',
      avatar_url: profile?.avatar_url || null,
      status: presenceStatus,
      online_at: new Date().toISOString(),
      game_activity: gameActivity?.name ? {
        name: gameActivity.name,
        startedAt: gameActivity.startedAt,
        artworkUrl: gameActivity.artworkUrl
      } : null
    }).catch(() => {})
  }, [gameActivity, onlinePresenceReady, session, profile?.display_name, profile?.avatar_url, profile?.status, automaticallyIdle])

  useEffect(() => {
    setChannelReplyTo(null)
  }, [activeChannel])

  useEffect(() => {
    if (!session?.user?.id || !activeVoiceChannelId || !['voice', 'stage'].includes(channels.find(channel => channel.id === activeVoiceChannelId)?.type)) {
      setVoiceChatMessages([])
      return undefined
    }
    let cancelled = false
    async function loadVoiceChatMessages() {
      const { data, error } = await supabase.from('messages')
        .select('id, content, created_at, user_id, profiles(display_name, avatar_url)')
        .eq('channel_id', activeVoiceChannelId)
        .order('created_at', { ascending: true })
        .limit(100)
      if (cancelled) return
      if (error) {
        setNotice(`Could not load voice chat: ${error.message}`)
        return
      }
      setVoiceChatMessages(data || [])
    }
    loadVoiceChatMessages()
    const subscription = supabase.channel(`voice-chat-messages-${activeVoiceChannelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel_id=eq.${activeVoiceChannelId}` }, async payload => {
        const { data: sender } = await supabase.from('profiles')
          .select('display_name, avatar_url')
          .eq('id', payload.new.user_id)
          .maybeSingle()
        if (!cancelled) {
          setVoiceChatMessages(previous => previous.some(message => message.id === payload.new.id)
            ? previous
            : [...previous, { ...payload.new, profiles: sender }])
        }
      })
      .subscribe()
    return () => {
      cancelled = true
      supabase.removeChannel(subscription)
    }
  }, [session?.user?.id, activeVoiceChannelId, channels])

  useEffect(() => {
    voiceChatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [voiceChatMessages])

  useEffect(() => {
    if (!session || !activeChannel || ['voice', 'stage'].includes(channels.find(channel => channel.id === activeChannel)?.type)) { setMessages([]); return }
    let cancelled = false
    async function loadMessages() {
      const { data, error } = await supabase.from('messages')
        .select('id, content, created_at, user_id, reply_to_id, bot_key, profiles(display_name, avatar_url)')
        .eq('channel_id', activeChannel).order('created_at', { ascending: true }).limit(100)
      if (cancelled) return
      if (error) { setNotice(`Could not load messages: ${error.message}`); return }
      setMessages(data || [])
    }
    loadMessages()
    const channel = supabase.channel(`messages-${activeChannel}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel_id=eq.${activeChannel}` }, async payload => {
        const { data } = await supabase.from('profiles').select('display_name, avatar_url').eq('id', payload.new.user_id).maybeSingle()
        if (!cancelled) setMessages(prev => prev.some(m => m.id === payload.new.id) ? prev : [...prev, { ...payload.new, profiles: data }])
      }).subscribe()
    return () => { cancelled = true; supabase.removeChannel(channel) }
  }, [session, activeChannel, channels])

  useEffect(() => {
    if (!session || !activeChannel || ['voice', 'stage'].includes(channels.find(channel => channel.id === activeChannel)?.type)) {
      setChannelTypingUsers([])
      return
    }
    const typingChannel = supabase.channel(`typing-${activeChannel}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!payload?.userId || payload.userId === session.user.id) return
        if (payload.isTyping) {
          setChannelTypingUsers(previous => [...previous.filter(user => user.userId !== payload.userId), { userId: payload.userId, displayName: payload.displayName || 'Someone' }])
          clearTimeout(channelTypingTimersRef.current[payload.userId])
          channelTypingTimersRef.current[payload.userId] = setTimeout(() => {
            setChannelTypingUsers(previous => previous.filter(user => user.userId !== payload.userId))
          }, 3000)
        } else {
          clearTimeout(channelTypingTimersRef.current[payload.userId])
          setChannelTypingUsers(previous => previous.filter(user => user.userId !== payload.userId))
        }
      })
      .subscribe()
    channelTypingChannelRef.current = typingChannel
    return () => {
      channelTypingChannelRef.current = null
      Object.values(channelTypingTimersRef.current).forEach(clearTimeout)
      channelTypingTimersRef.current = {}
      setChannelTypingUsers([])
      supabase.removeChannel(typingChannel)
    }
  }, [session?.user?.id, activeChannel])

  function handleChannelDraftChange(value) {
    setDraft(value)
    if (!session || !activeChannel || !channelTypingChannelRef.current) return
    channelTypingChannelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: session.user.id, displayName: profile?.display_name || 'Someone', isTyping: Boolean(value.trim()) }
    })
  }

  function scrollToChatMessage(kind, messageId) {
    if (!messageId) return
    document.getElementById(`${kind}-message-${messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function saveChannelMessageEdit(message) {
    const content = channelEditDraft.trim()
    if (!content || !message || message.user_id !== session.user.id) return
    const { error } = await supabase.from('messages')
      .update({ content })
      .eq('id', message.id)
      .eq('user_id', session.user.id)
    if (error) { setNotice(`Could not edit message: ${error.message}`); return }
    setMessages(previous => previous.map(item => item.id === message.id ? { ...item, content } : item))
    setChannelEditingId('')
    setChannelEditDraft('')
  }

  async function deleteChannelMessage(message) {
    if (!message || message.user_id !== session.user.id) return
    const { data: deletedRows, error } = await supabase.from('messages')
      .delete()
      .eq('id', message.id)
      .eq('user_id', session.user.id)
      .select('id')
    if (error) { setNotice(`Could not delete message: ${error.message}`); return }
    if (!deletedRows?.some(row => row.id === message.id)) {
      setNotice('Message was not deleted. Check your server permissions or message delete policy.')
      return
    }
    setMessages(previous => previous.filter(item => item.id !== message.id))
    if (channelReplyTo?.id === message.id) setChannelReplyTo(null)
    setChannelMessageMenu(null)
  }

  function openMessageAuthorProfile(message, event) {
    if (message?.bot_key) {
      event?.stopPropagation()
      const installedBot = communityBots.find(bot => bot.bot_key === message.bot_key)
      setSelectedBotProfile(installedBot || {
        bot_key: message.bot_key,
        name: message.bot_key === 'nexora-bot' ? 'Nexora Bot' : 'Nexora App',
        description: 'I’m Nexora Bot, your official community assistant. I can help with commands, community information, and useful server tools. 💜',
        avatar_style: 'assistant',
        commands: [
          { name: 'help', description: 'Show available Nexora Bot commands.', usage: '/help' },
          { name: 'about', description: 'Learn about Nexora.', usage: '/about' }
        ]
      })
      return
    }
    const member = message.user_id === session.user.id
      ? profile
      : (allMembers.find(item => item.id === message.user_id) || { ...message.profiles, id: message.user_id })
    openMemberProfilePreview(member, event, true)
  }

  function handleMessageAuthorContextMenu(message, event) {
    if (message?.bot_key) {
      event?.preventDefault()
      event?.stopPropagation()
      return
    }
    const member = message.user_id === session.user.id
      ? profile
      : (allMembers.find(item => item.id === message.user_id) || { ...message.profiles, id: message.user_id })
    openMemberContextMenu(member, event, true)
  }

  function speakChatMessage(message) {
    const text = String(message?.content || '').replace(/^(GIF:|STICKER:)/, '')
    if (!text || !('speechSynthesis' in window)) {
      setNotice('Speak Message is not available on this device.')
      return
    }
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
    setChannelMessageMenu(null)
  }

  async function getNexoraBotReply(channelId, commandText, installedBots) {
    const commandName = commandText.trim().slice(1).split(/\s+/)[0]?.toLowerCase()
    const supportedCommands = new Set(['help','about','ping','serverinfo','membercount','userinfo','poll','vote','suggest','warn','warnings','timeout','slowmode','lock','unlock','announce','setwelcome','setgoodbye','botconfig','remind'])
    if (!commandText.startsWith('/') || !supportedCommands.has(commandName) || !installedBots.some(item => item.bot_key === 'nexora-bot')) return null
    const { data, error } = await supabase.rpc('nexora_bot_run_command', {
      _channel_id: channelId,
      _command_text: commandText
    })
    if (error) {
      return { bot_key: 'nexora-bot', content: 'I could not run that command: ' + error.message }
    }
    const content = typeof data === 'string' ? data : data?.content
    return content ? { bot_key: 'nexora-bot', content } : null
  }

  async function sendNexoraBotReply(channelId, reply) {
    if (!reply || !session?.user?.id || botReplyInFlightRef.current) return
    botReplyInFlightRef.current = true
    setBotReplyBusy(true)
    const { data, error } = await supabase.from('messages')
      .insert({ channel_id: channelId, user_id: session.user.id, content: reply.content, bot_key: reply.bot_key })
      .select('id, channel_id, user_id, content, created_at, bot_key')
      .maybeSingle()
    setBotReplyBusy(false)
    botReplyInFlightRef.current = false
    if (error || !data?.id) { setNotice('Nexora Bot could not reply: ' + (error?.message || 'message was not accepted')); return }
    setMessages(previous => previous.some(item => item.id === data.id) ? previous : [...previous, { ...data, profiles: { display_name: 'Nexora Bot', avatar_url: null } }])
  }

  async function sendMessage(e) {
    e.preventDefault()
    const content = draft.trim()
    if (!content || !activeChannel || busy) return
    const botReply = content.startsWith('/') ? await getNexoraBotReply(activeChannel, content, communityBots.filter(bot => bot.community_id === activeCommunityId && bot.is_enabled !== false)) : null
    if (botReply) {
      if (botReplyInFlightRef.current) return
      setBusy(true)
      setChannelReplyTo(null)
      handleChannelDraftChange('')
      try {
        await sendNexoraBotReply(activeChannel, botReply)
      } finally {
        setBusy(false)
      }
      return
    }
    setBusy(true)
    const payload = { channel_id: activeChannel, user_id: session.user.id, content }
    if (channelReplyTo?.id) payload.reply_to_id = channelReplyTo.id
    const { data: insertedMessage, error } = await supabase.from('messages').insert(payload).select('id').maybeSingle()
    if (error) setNotice(`Message not sent: ${error.message}`)
    else if (!insertedMessage?.id) setNotice('AutoMod blocked that message. Check the server rules before trying again.')
    else {
      setChannelReplyTo(null)
      handleChannelDraftChange('')
      refreshMemberProgress()
      if (/^\/(play|pause|resume|skip|stop|queue)\b/i.test(content)) {
        const musicInstalled = communityBots.some(bot => bot.bot_key === 'nexora-music' && bot.is_enabled !== false && bot.community_id === activeCommunityId)
        const voiceChannel = voicePresenceChannelRef.current
        if (!musicInstalled) {
          setNotice('Nexora Music is not detected in the currently selected community. Open Server Settings → Members and confirm it is installed, then retry.')
        } else if (!joinedVoiceChannelId) {
          setNotice('Join a voice room in this community before using music commands.')
        } else if (!voiceChannel) {
          setNotice('Your voice connection is not ready yet. Leave and rejoin the voice room, then retry.')
        } else {
          // The channel ref is assigned before subscribe() completes. Use the
          // Realtime channel itself as the source of truth instead of React
          // state, which can lag behind a successful SUBSCRIBED callback.
          const { error: commandError } = await voiceChannel.send({
            type: 'broadcast',
            event: 'music-command',
            payload: {
              room_id: joinedVoiceChannelId,
              community_id: activeCommunityId,
              user_id: session.user.id,
              command: content
            }
          })
          if (commandError) setNotice(`Music command could not reach the bot: ${commandError.message}`)
        }
      }
    }
    setBusy(false)
  }

  async function sendVoiceChatMessage(event) {
    event.preventDefault()
    const content = voiceChatDraft.trim()
    const channelId = activeVoiceChannelId
    if (!content || !channelId || joinedVoiceChannelId !== channelId || voicePresenceStatus !== 'connected' || voiceChatBusy) return
    setVoiceChatBusy(true)
    const { data, error } = await supabase.from('messages')
      .insert({ channel_id: channelId, user_id: session.user.id, content })
      .select('id')
      .maybeSingle()
    if (error) {
      setNotice(`Message not sent: ${error.message}`)
    } else if (!data?.id) {
      setNotice('AutoMod blocked that message. Check the server rules before trying again.')
    } else {
      setVoiceChatDraft('')
      refreshMemberProgress()
      if (/^\/(play|pause|resume|skip|stop|queue)\b/i.test(content)) {
        const musicInstalled = communityBots.some(bot => bot.bot_key === 'nexora-music' && bot.is_enabled !== false && bot.community_id === activeCommunityId)
        const voiceChannel = voicePresenceChannelRef.current
        if (!musicInstalled) {
          setNotice('Nexora Music is not detected in the currently selected community. Open Server Settings → Members and confirm it is installed, then retry.')
        } else if (!voiceChannel) {
          setNotice('Your voice connection is not ready yet. Leave and rejoin the voice room, then retry.')
        } else {
          const { error: commandError } = await voiceChannel.send({
            type: 'broadcast',
            event: 'music-command',
            payload: {
              room_id: channelId,
              community_id: activeCommunityId,
              user_id: session.user.id,
              command: content
            }
          })
          if (commandError) setNotice(`Music command could not reach the bot: ${commandError.message}`)
        }
      }
    }
    setVoiceChatBusy(false)
  }

  async function createCommunity(e) {
    e.preventDefault()
    if (platformFeatureFlags.new_community_creation === false) { setNotice('Community creation is temporarily disabled by Nexora. You can still join with an invite.'); return }
    if (!communityName.trim() || communityBusy) return
    setCommunityBusy(true)
    const { data, error } = await supabase.rpc('create_community', { _name: communityName.trim() })
    if (error) setNotice(`Could not create community: ${error.message}`)
    else {
      const { data: created, error: fetchError } = await supabase.from('communities').select('id, name, owner_id, created_at, description, icon_url, banner_url').eq('id', data).single()
      if (fetchError) setNotice(`Community created, but could not load it: ${fetchError.message}`)
      else { setCommunities(prev => [...prev, created]); setActiveCommunityId(created.id); setHomeMode(false); setMainView('channels'); setNotice(`${created.name} created`) }
      setCommunityName(''); setCommunityModal(false)
    }
    setCommunityBusy(false)
  }

  async function joinCommunity(e) {
    e.preventDefault()
    if (!inviteInput.trim() || communityBusy) return
    setCommunityBusy(true)
    const match = inviteInput.trim().match(/(?:\/|invite[:/])([a-f0-9]{32})\/?$/i)
    const code = (match?.[1] || inviteInput.trim()).replace(/[^a-f0-9]/gi, '')
    const { data: joinedId, error } = await supabase.rpc('join_community_by_invite', { _code: code })
    if (error) setNotice(`Could not join community: ${error.message}`)
    else {
      const { data: joined, error: fetchError } = await supabase.from('communities').select('id, name, owner_id, created_at, description, icon_url, banner_url').eq('id', joinedId).single()
      if (fetchError) setNotice(`Joined, but could not load community: ${fetchError.message}`)
      else {
        setCommunities(prev => prev.some(c => c.id === joined.id) ? prev : [...prev, joined])
        setActiveCommunityId(joined.id)
        setHomeMode(false)
        setMainView('channels')
        setNotice(`Joined ${joined.name}`)
        const [{ data: welcome }, { data: completion }] = await Promise.all([
          supabase.from('nexora_community_onboarding').select('welcome_title,welcome_message,rules,require_rules_acceptance').eq('community_id', joined.id).maybeSingle(),
          supabase.from('nexora_community_onboarding_completions').select('accepted_rules_at').eq('community_id', joined.id).eq('user_id', session.user.id).maybeSingle()
        ])
        if (welcome && !completion?.accepted_rules_at) setCommunityWelcomePrompt({ communityId: joined.id, communityName: joined.name, ...welcome })
      }
      setInviteInput(''); setCommunityModal(false)
    }
    setCommunityBusy(false)
  }

  async function createCommunityInvite(copyInfo = false) {
    if (!activeCommunityId) return
    setCommunityMenuOpen(false)
    if (!copyInfo) {
      setServerInviteModalOpen(true)
      setServerInviteSearch('')
      setServerInviteSentIds([])
      setServerInviteEditing(false)
      setServerInviteExpiryHours('720')
      setServerInviteLink('')
      setServerInviteLoading(true)
      const { data: code, error } = await supabase.rpc('create_community_invite', {
        _community_id: activeCommunityId,
        _expires_in_hours: 720,
        _max_uses: null
      })
      setServerInviteLoading(false)
      if (error) { setNotice(`Could not create invite: ${error.message}`); return }
      setServerInviteLink(`nexora://invite/${code}`)
      return
    }
    const { data: code, error } = await supabase.rpc('create_community_invite', { _community_id: activeCommunityId })
    if (error) { setNotice(`Could not create invite: ${error.message}`); return }
    const inviteLink = `nexora://invite/${code}`
    const clipboardText = `${activeCommunity?.name || 'Nexora community'}\nJoin my community on Nexora: ${inviteLink}`
    try { await navigator.clipboard.writeText(clipboardText); setNotice('Community info and invite link copied!') }
    catch { setNotice(clipboardText) }
  }

  async function updateServerInviteExpiry() {
    if (!activeCommunityId || serverInviteLoading) return
    setServerInviteLoading(true)
    const expiresInHours = serverInviteExpiryHours === 'never' ? null : Number(serverInviteExpiryHours)
    const { data: code, error } = await supabase.rpc('create_community_invite', {
      _community_id: activeCommunityId,
      _expires_in_hours: expiresInHours,
      _max_uses: null
    })
    setServerInviteLoading(false)
    if (error) { setNotice(`Could not update invite link: ${error.message}`); return }
    setServerInviteLink(`nexora://invite/${code}`)
    setServerInviteEditing(false)
    setNotice('A new invite link has been created with the selected expiration.')
  }

  async function sendServerInviteToFriend(memberId) {
    if (!memberId || !serverInviteLink || serverInviteSendingId) return
    if (communityMemberIds.includes(memberId)) return
    setServerInviteSendingId(memberId)
    const me = session.user.id
    const user_one = me < memberId ? me : memberId
    const user_two = me < memberId ? memberId : me
    let conversation = dmConversations.find(item => item.user_one === user_one && item.user_two === user_two)
    if (!conversation) {
      const { data, error } = await supabase.from('dm_conversations')
        .insert({ user_one, user_two, status: 'accepted', requested_by: null })
        .select('id, public_id, user_one, user_two, status, requested_by, created_at')
        .single()
      if (error) {
        const retry = await supabase.from('dm_conversations')
          .select('id, public_id, user_one, user_two, status, requested_by, created_at')
          .eq('user_one', user_one).eq('user_two', user_two).maybeSingle()
        if (retry.error || !retry.data) {
          setServerInviteSendingId('')
          setNotice(`Could not open a DM with this friend: ${error.message}`)
          return
        }
        conversation = retry.data
      } else conversation = data
      setDmConversations(previous => previous.some(item => item.id === conversation.id) ? previous : [conversation, ...previous])
    }
    if (conversation.status !== 'accepted') {
      setServerInviteSendingId('')
      setNotice('This friend’s message request must be accepted before sending an invite.')
      return
    }
    let inviteCounts
    try {
      inviteCounts = await getServerInviteCounts(activeCommunityId)
    } catch (countError) {
      setServerInviteSendingId('')
      setNotice('Could not load server invite statistics: ' + countError.message)
      return
    }
    const invitePayload = {
      version: 1,
      code: serverInviteLink.split('/').pop(),
      community_id: activeCommunityId,
      name: activeCommunity?.name || 'Nexora Server',
      icon_url: activeCommunity?.icon_url || '',
      banner_url: activeCommunity?.banner_url || '',
      ...inviteCounts,
      created_at: activeCommunity?.created_at || null
    }
    const { error } = await supabase.from('dm_messages').insert({
      conversation_id: conversation.id,
      sender_id: me,
      content: 'NEXORA_SERVER_INVITE:' + JSON.stringify(invitePayload)
    })
    setServerInviteSendingId('')
    if (error) { setNotice(`Could not send server invite: ${error.message}`); return }
    setServerInviteSentIds(previous => [...new Set([...previous, memberId])])
  }


  async function loadCommunityRoles() {
    if (!activeCommunityId) return
    setCommunityRolesLoading(true)
    const { data, error } = await supabase
      .from('community_roles')
      .select('id, community_id, name, color, position, permissions, created_at, updated_at')
      .eq('community_id', activeCommunityId)
      .order('position', { ascending: false })
      .order('created_at', { ascending: true })
    setCommunityRolesLoading(false)
    if (error) {
      setNotice(`Could not load roles: ${error.message}`)
      return
    }
    setCommunityRoles(data || [])
  }

  function openNewCommunityRole() {
    setEditingCommunityRoleId(null)
    setCommunityRoleDraft({ name: '', color: '#99AAB5', permissions: {} })
    setCommunityRoleEditorOpen(true)
  }

  function openEditCommunityRole(role) {
    setEditingCommunityRoleId(role.id)
    setCommunityRoleDraft({
      name: role.name || '',
      color: role.color || '#99AAB5',
      permissions: role.permissions || {}
    })
    setCommunityRoleEditorOpen(true)
  }

  async function saveCommunityRole(event) {
    event.preventDefault()
    if (!activeCommunityId || communityRoleSaving) return
    const name = communityRoleDraft.name.trim()
    if (!name) {
      setNotice('Enter a name for this role.')
      return
    }
    setCommunityRoleSaving(true)
    const permissions = Object.fromEntries(COMMUNITY_ROLE_PERMISSIONS.map(item => [item.key, communityRoleDraft.permissions[item.key] === true]))
    let error = null
    if (editingCommunityRoleId) {
      ({ error } = await supabase.rpc('update_community_role', {
        _community_id: activeCommunityId,
        _role_id: editingCommunityRoleId,
        _name: name,
        _color: communityRoleDraft.color,
        _position: communityRoles.find(role => role.id === editingCommunityRoleId)?.position ?? 0,
        _permissions: permissions
      }))
    } else {
      const nextPosition = communityRoles.length ? Math.max(...communityRoles.map(role => Number(role.position) || 0)) + 1 : 1
      const result = await supabase.rpc('create_community_role', {
        _community_id: activeCommunityId,
        _name: name,
        _color: communityRoleDraft.color,
        _position: nextPosition,
        _permissions: permissions
      })
      error = result.error
    }
    setCommunityRoleSaving(false)
    if (error) {
      setNotice(`Could not save role: ${error.message}`)
      return
    }
    setCommunityRoleEditorOpen(false)
    setNotice(editingCommunityRoleId ? 'Role updated.' : 'Role created.')
    await loadCommunityRoles()
  }

  function startSidebarDrag(event, item) {
    if (!canManageChannels) return
    setDraggedSidebarItem(item)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', JSON.stringify(item))
  }

  function readSidebarDrag(event) {
    try {
      return JSON.parse(event.dataTransfer.getData('text/plain') || 'null') || draggedSidebarItem
    } catch {
      return draggedSidebarItem
    }
  }

  async function reorderSidebarCategories(draggedId, targetId) {
    if (!canManageChannels || !activeCommunityId || !draggedId || !targetId || draggedId === targetId) return
    const previous = channelCategories
    const next = [...previous]
    const from = next.findIndex(item => item.id === draggedId)
    const to = next.findIndex(item => item.id === targetId)
    if (from < 0 || to < 0) return
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    const normalized = next.map((item, index) => ({ ...item, position: index }))
    setChannelCategories(normalized)
    setDraggedSidebarItem(null)
    const { error } = await supabase.rpc('nexora_reorder_channel_items', {
      _community_id: activeCommunityId,
      _item_type: 'category',
      _ordered_ids: normalized.map(item => item.id)
    })
    if (error) {
      setChannelCategories(previous)
      setNotice(`Could not save category order: ${error.message}`)
    }
  }

  async function persistSidebarChannelOrder(orderedChannels, categoryId, channelType) {
    const { error } = await supabase.rpc('nexora_reorder_channel_items', {
      _community_id: activeCommunityId,
      _item_type: 'channel',
      _ordered_ids: orderedChannels.map(item => item.id),
      _category_id: categoryId,
      _channel_type: channelType
    })
    if (error) throw error
  }

  async function dropSidebarChannelOnChannel(draggedId, targetId) {
    if (!canManageChannels || !activeCommunityId || !draggedId || !targetId || draggedId === targetId) return
    const dragged = channels.find(item => item.id === draggedId)
    const target = channels.find(item => item.id === targetId)
    if (!dragged || !target || dragged.type !== target.type) return
    const previous = channels
    const destinationCategoryId = target.category_id || null
    const originalCategoryId = dragged.category_id || null
    try {
      if (originalCategoryId !== destinationCategoryId) {
        const { error } = await supabase.rpc('nexora_move_channel_to_category', {
          _community_id: activeCommunityId,
          _channel_id: dragged.id,
          _category_id: destinationCategoryId
        })
        if (error) throw error
      }
      const group = previous
        .filter(item => item.id !== dragged.id && (item.category_id || null) === destinationCategoryId && item.type === dragged.type)
        .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0))
      const targetIndex = group.findIndex(item => item.id === target.id)
      group.splice(targetIndex < 0 ? group.length : targetIndex, 0, { ...dragged, category_id: destinationCategoryId })
      await persistSidebarChannelOrder(group, destinationCategoryId, dragged.type)
      const positions = new Map(group.map((item, index) => [item.id, index]))
      setChannels(current => current.map(item => positions.has(item.id)
        ? { ...item, category_id: destinationCategoryId, position: positions.get(item.id) }
        : item))
      setNotice('Channel order saved.')
    } catch (error) {
      if (originalCategoryId !== destinationCategoryId) {
        await supabase.rpc('nexora_move_channel_to_category', {
          _community_id: activeCommunityId,
          _channel_id: dragged.id,
          _category_id: originalCategoryId,
          _position: dragged.position ?? 0
        })
      }
      setChannels(previous)
      setNotice(`Could not move or reorder channel: ${error.message || 'Unknown error'}`)
    } finally {
      setDraggedSidebarItem(null)
    }
  }

  async function dropSidebarChannelOnCategory(draggedId, categoryId) {
    if (!canManageChannels || !activeCommunityId || !draggedId) return
    const dragged = channels.find(item => item.id === draggedId)
    if (!dragged || (dragged.category_id || null) === (categoryId || null)) return
    const previous = channels
    try {
      const { error } = await supabase.rpc('nexora_move_channel_to_category', {
        _community_id: activeCommunityId,
        _channel_id: dragged.id,
        _category_id: categoryId || null
      })
      if (error) throw error
      const group = previous
        .filter(item => item.id !== dragged.id && (item.category_id || null) === (categoryId || null) && item.type === dragged.type)
        .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0))
      group.push({ ...dragged, category_id: categoryId || null })
      await persistSidebarChannelOrder(group, categoryId || null, dragged.type)
      const positions = new Map(group.map((item, index) => [item.id, index]))
      setChannels(current => current.map(item => positions.has(item.id)
        ? { ...item, category_id: categoryId || null, position: positions.get(item.id) }
        : item))
      setNotice(categoryId ? 'Channel moved into category.' : 'Channel moved out of its category.')
    } catch (error) {
      await supabase.rpc('nexora_move_channel_to_category', {
        _community_id: activeCommunityId,
        _channel_id: dragged.id,
        _category_id: dragged.category_id || null,
        _position: dragged.position ?? 0
      })
      setChannels(previous)
      setNotice(`Could not move channel: ${error.message || 'Unknown error'}`)
    } finally {
      setDraggedSidebarItem(null)
    }
  }

  async function reorderCommunityRoles(draggedId, targetId) {
    if (!activeCommunityId || !draggedId || !targetId || draggedId === targetId) return
    const previous = [...communityRoles]
    const next = [...communityRoles]
    const from = next.findIndex(role => role.id === draggedId)
    const to = next.findIndex(role => role.id === targetId)
    if (from < 0 || to < 0) return
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    const normalized = next.map((role, index) => ({ ...role, position: next.length - index }))
    setCommunityRoles(normalized)
    setDraggedCommunityRoleId(null)
    const { error } = await supabase.rpc('reorder_community_roles', {
      _community_id: activeCommunityId,
      _ordered_role_ids: normalized.map(role => role.id)
    })
    if (error) {
      setCommunityRoles(previous)
      setNotice(`Could not save role order: ${error.message}`)
    } else {
      setNotice('Role hierarchy saved.')
      setCommunityRoles(normalized)
    }
  }

  async function deleteCommunityRole(role) {
    if (!activeCommunityId || !window.confirm(`Delete the ${role.name} role? Members assigned to it will lose this role.`)) return
    const { error } = await supabase.rpc('delete_community_role', {
      _community_id: activeCommunityId,
      _role_id: role.id
    })
    if (error) {
      setNotice(`Could not delete role: ${error.message}`)
      return
    }
    setCommunityRoles(current => current.filter(item => item.id !== role.id))
    if (editingCommunityRoleId === role.id) setCommunityRoleEditorOpen(false)
    setNotice(`${role.name} role deleted.`)
  }

  function moderateCommunityMember(targetUserId, action) {
    if (!activeCommunityId || !targetUserId || targetUserId === session.user.id) return
    const target = allMembers.find(member => member.id === targetUserId)
    setModerationReason('')
    setModerationDialog({ targetUserId, action, target })
  }

  async function confirmModerateCommunityMember(event) {
    event?.preventDefault()
    if (!moderationDialog || moderationBusy || !activeCommunityId) return
    const { targetUserId, action, target } = moderationDialog
    const actionLabel = action === 'ban' ? 'ban' : 'kick'
    setModerationBusy(true)
    const { error } = await supabase.rpc('moderate_community_member', {
      _community_id: activeCommunityId,
      _target_user_id: targetUserId,
      _action: action,
      _reason: moderationReason.trim()
    })
    setModerationBusy(false)
    if (error) {
      setNotice(`Could not ${actionLabel} member: ${error.message}`)
      return
    }
    setCommunityMemberIds(current => current.filter(id => id !== targetUserId))
    setSelectedProfile(null)
    setModerationDialog(null)
    setModerationReason('')
    setNotice(`${target?.display_name || 'Member'} ${action === 'ban' ? 'banned' : 'kicked'} from the community.`)
  }

  async function loadCommunityAutomod() {
    if (!activeCommunityId || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')) {
      setAutomodEvents([])
      return
    }
    setAutomodLoading(true)
    const [settingsResult, eventsResult] = await Promise.all([
      supabase.from('nexora_automod_settings').select('block_invites, block_external_links, block_banned_words, anti_spam, max_messages_per_10_seconds, banned_words').eq('community_id', activeCommunityId).maybeSingle(),
      supabase.from('nexora_automod_events').select('id, user_id, channel_id, rule_key, reason, content_excerpt, created_at').eq('community_id', activeCommunityId).order('created_at', { ascending: false }).limit(100)
    ])
    setAutomodLoading(false)
    if (settingsResult.error || eventsResult.error) {
      const error = settingsResult.error || eventsResult.error
      setNotice(`Could not load AutoMod: ${error.message}`)
      return
    }
    const defaults = { block_invites: false, block_external_links: false, block_banned_words: false, anti_spam: false, max_messages_per_10_seconds: 6, banned_words: [] }
    const settings = { ...defaults, ...(settingsResult.data || {}) }
    setAutomodSettings(settings)
    setAutomodWordsDraft((settings.banned_words || []).join('\n'))
    setAutomodEvents(eventsResult.data || [])
  }

  async function saveCommunityAutomod(event) {
    event.preventDefault()
    if (!activeCommunityId || automodSaving || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')) return
    const bannedWords = [...new Set(automodWordsDraft.split(/[\n,]/).map(word => word.trim().toLowerCase()).filter(Boolean))].slice(0, 30)
    setAutomodSaving(true)
    const { error } = await supabase.rpc('nexora_automod_save_settings', {
      _community_id: activeCommunityId,
      _block_invites: automodSettings.block_invites,
      _block_external_links: automodSettings.block_external_links,
      _block_banned_words: automodSettings.block_banned_words,
      _anti_spam: automodSettings.anti_spam,
      _max_messages_per_10_seconds: Number(automodSettings.max_messages_per_10_seconds) || 6,
      _banned_words: bannedWords
    })
    setAutomodSaving(false)
    if (error) { setNotice(`Could not save AutoMod settings: ${error.message}`); return }
    setAutomodSettings(current => ({ ...current, banned_words: bannedWords }))
    setAutomodWordsDraft(bannedWords.join('\n'))
    setNotice('AutoMod settings saved.')
    await loadCommunityAutomod()
  }

  async function createChannel(e) {
    e.preventDefault()
    const name = newChannel.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-')
    if (!name || !activeCommunityId) return
    const channelType = ['voice', 'stage'].includes(newChannelType) ? newChannelType : 'text'
    const categoryId = newChannelCategoryId || null
    const { error: insertError } = await supabase.from('channels').insert({
      name,
      type: channelType,
      created_by: session.user.id,
      community_id: activeCommunityId,
      category_id: categoryId
    })
    if (insertError) {
      setNotice(`Could not create channel: ${insertError.message}`)
      return
    }

    // Fetch in a separate request so the row is committed before the
    // restrictive SELECT visibility policy evaluates it.
    let channelQuery = supabase.from('channels').select('*')
      .eq('community_id', activeCommunityId)
      .eq('created_by', session.user.id)
      .eq('name', name)
      .order('created_at', { ascending: false })
      .limit(1)
    channelQuery = categoryId
      ? channelQuery.eq('category_id', categoryId)
      : channelQuery.is('category_id', null)
    const { data, error } = await channelQuery.maybeSingle()
    if (error || !data) {
      setNotice(`Channel was inserted, but could not be loaded: ${error?.message || 'The channel is not visible under the current permissions.'}`)
      return
    }

    {
      setChannels(prev => [...prev, { ...data, type: data.type || channelType }])
      if (serverSettingsTab !== 'channels') {
        if (channelType === 'voice' || channelType === 'stage') {
          setActiveVoiceChannelId(data.id)
          setMainView('voice-room')
        } else {
          setActiveChannel(data.id)
          setMainView('channels')
        }
      }
      setNewChannel('')
      setNewChannelType('text')
      setNewChannelCategoryId(null)
      setModal(false)
      setNotice(`${channelType === 'stage' ? 'Stage channel' : channelType === 'voice' ? 'Voice room' : 'Text channel'} #${name} created`)
    }
  }

  async function createChannelCategory(event) {
    event?.preventDefault?.()
    const name = createCategoryName.trim()
    if (!activeCommunityId || !name || createCategoryBusy) return
    setCreateCategoryBusy(true)
    setCreateCategoryError('')
    try {
      const { data, error } = await supabase.rpc('nexora_manage_channel_category', {
        _community_id: activeCommunityId,
        _category_id: null,
        _name: name,
        _position: channelCategories.length
      })
      if (error) throw error
      if (!data) throw new Error('The database did not return the new category ID.')
      const created = { id: data, community_id: activeCommunityId, name, position: channelCategories.length }
      setChannelCategories(current => [...current, created])
      setCreateCategoryOpen(false)
      setCreateCategoryName('')
      setNotice(`Category ${created.name} created.`)
    } catch (error) {
      const message = error?.message || 'Unknown error'
      setCreateCategoryError(message)
      setNotice(`Could not create category: ${message}`)
    } finally {
      setCreateCategoryBusy(false)
    }
  }

  async function loadCommunityBans() {
    if (!activeCommunityId || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')) return
    setCommunityBansLoading(true)
    const { data, error } = await supabase.from('community_bans')
      .select('user_id, banned_by, reason, created_at')
      .eq('community_id', activeCommunityId)
      .order('created_at', { ascending: false })
    setCommunityBansLoading(false)
    if (error) { setNotice(`Could not load community bans: ${error.message}`); return }
    setCommunityBans(data || [])
  }

  async function unbanCommunityMember(memberId) {
    if (!activeCommunityId || !memberId || communityUnbanBusyId) return
    setCommunityUnbanBusyId(memberId)
    const { error } = await supabase.rpc('nexora_unban_community_member', { _community_id: activeCommunityId, _target_user_id: memberId })
    setCommunityUnbanBusyId('')
    if (error) { setNotice(`Could not remove community ban: ${error.message}`); return }
    setCommunityBans(current => current.filter(item => item.user_id !== memberId))
    setNotice('Community ban removed. The member can join again if they have a valid invite.')
  }
  function openCommunitySettings() {
    if (!activeCommunity) return
    if (!isCommunityOwnerOrGlobalOwner && userRole !== 'admin' && !canManageCommunityRoles && !canViewAuditLog) {
      setNotice('You need permission to open these server settings.')
      setCommunityMenuOpen(false)
      return
    }
    setCommunitySettings({
      name: activeCommunity.name || '',
      description: activeCommunity.description || '',
      icon_url: activeCommunity.icon_url || '',
      banner_url: activeCommunity.banner_url || ''
    })
    setServerSettingsTab((isCommunityOwnerOrGlobalOwner || userRole === 'admin') ? 'overview' : canManageCommunityRoles ? 'roles' : 'audit-log')
    setServerMemberSearch('')
    setCommunityRoleEditorOpen(false)
    setMainView('server-settings')
    setCommunityMenuOpen(false)
  }

  async function uploadCommunityIcon(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !activeCommunityId || communityIconUploading) return
    const allowedStatic = ['image/png', 'image/jpeg', 'image/webp']
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
    const isGlobalStaff = userRole === 'owner' || userRole === 'admin'
    const canUseAnimatedServerIcon = isGlobalStaff || (isNexoraPlusMax && isCommunityOwnerOrGlobalOwner)
    if (isGif && !canUseAnimatedServerIcon) {
      setNotice('Animated server icons require Nexora Plus Max and community-owner permissions.')
      return
    }
    if (!isGif && !allowedStatic.includes(file.type)) {
      setNotice('Choose a PNG, JPG or WebP image' + (isGlobalStaff ? ', or a GIF.' : '.'))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice('Server icons must be 5 MB or smaller.')
      return
    }
    setCommunityIconUploading(true)
    try {
      const extension = isGif ? 'gif' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${activeCommunityId}/server-icon.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('community-icons')
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (uploadError) throw uploadError
      const { data: publicData } = supabase.storage.from('community-icons').getPublicUrl(path)
      const iconUrl = `${publicData.publicUrl}?v=${Date.now()}`
      const { error: saveError } = await supabase.rpc('update_community_icon', {
        _community_id: activeCommunityId,
        _icon_url: iconUrl
      })
      if (saveError) throw saveError
      setCommunitySettings(current => ({ ...current, icon_url: iconUrl }))
      setCommunities(current => current.map(item => item.id === activeCommunityId ? { ...item, icon_url: iconUrl } : item))
      setNotice(isGif ? 'Animated server icon uploaded!' : 'Server icon uploaded!')
    } catch (error) {
      setNotice(`Could not upload server icon: ${error.message || 'Unknown error'}`)
    } finally {
      setCommunityIconUploading(false)
    }
  }

  async function uploadCommunityBanner(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !activeCommunityId || communityBannerUploading || !isCommunityOwnerOrGlobalOwner) return

    const allowedStatic = ['image/png', 'image/jpeg', 'image/webp']
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
    const canUseAnimatedBanner = userRole === 'owner' || userRole === 'admin' || (isNexoraPlusMax && isCommunityOwnerOrGlobalOwner)
    if (isGif && !canUseAnimatedBanner) {
      setNotice('Animated server banners require Nexora Plus Max.')
      return
    }
    if (!isGif && !allowedStatic.includes(file.type)) {
      setNotice('Choose a PNG, JPG or WebP banner' + (canUseAnimatedBanner ? ', or a GIF.' : '.'))
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setNotice('Server banners must be 8 MB or smaller.')
      return
    }

    setCommunityBannerUploading(true)
    try {
      const extension = isGif ? 'gif' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${activeCommunityId}/server-banner.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('community-icons')
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (uploadError) throw uploadError

      const { data: publicData } = supabase.storage.from('community-icons').getPublicUrl(path)
      const bannerUrl = `${publicData.publicUrl}?v=${Date.now()}`
      setCommunitySettings(current => ({ ...current, banner_url: bannerUrl }))
      setNotice('Banner uploaded. Preview it, then select Save Changes to publish it.')
    } catch (error) {
      setNotice(`Could not upload server banner: ${error.message || 'Unknown error'}`)
    } finally {
      setCommunityBannerUploading(false)
    }
  }

  async function loadCommunityInvites() {
    if (!activeCommunityId) return
    setCommunityInvitesLoading(true)
    const { data, error } = await supabase.rpc('nexora_list_community_invites', { _community_id: activeCommunityId })
    setCommunityInvitesLoading(false)
    if (error) { setNotice(`Could not load invites: ${error.message}`); return }
    setCommunityInvites(data || [])
  }

  async function createManagedCommunityInvite(event) {
    event.preventDefault()
    if (!activeCommunityId || communityInviteCreating) return
    const expiresInHours = inviteExpiryHours === 'never' ? null : Number(inviteExpiryHours)
    const maxUses = inviteMaxUses.trim() ? Number(inviteMaxUses) : null
    if (expiresInHours !== null && (!Number.isInteger(expiresInHours) || expiresInHours < 1 || expiresInHours > 8760)) {
      setNotice('Choose a valid invite expiration.')
      return
    }
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
      setNotice('The invite use limit must be a positive whole number.')
      return
    }
    setCommunityInviteCreating(true)
    const { data: code, error } = await supabase.rpc('create_community_invite', {
      _community_id: activeCommunityId,
      _expires_in_hours: expiresInHours,
      _max_uses: maxUses
    })
    setCommunityInviteCreating(false)
    if (error) { setNotice(`Could not create invite: ${error.message}`); return }
    const inviteLink = `nexora://invite/${code}`
    try {
      await navigator.clipboard.writeText(inviteLink)
      setNotice('Invite created and link copied.')
    } catch {
      setNotice(inviteLink)
    }
    await loadCommunityInvites()
  }

  async function revokeCommunityInvite(inviteId) {
    if (!activeCommunityId || !inviteId) return
    const { error } = await supabase.rpc('nexora_revoke_community_invite', {
      _community_id: activeCommunityId,
      _invite_id: inviteId
    })
    if (error) { setNotice(`Could not revoke invite: ${error.message}`); return }
    setCommunityInvites(current => current.map(invite => invite.id === inviteId ? { ...invite, revoked_at: new Date().toISOString() } : invite))
    setNotice('Invite revoked.')
  }

  async function copyManagedInvite(code) {
    const inviteLink = `nexora://invite/${code}`
    try { await navigator.clipboard.writeText(inviteLink); setNotice('Invite link copied.') }
    catch { setNotice(inviteLink) }
  }

  async function saveManagedChannel(channel) {
    if (!activeCommunityId || !channel?.id || channelSettingsSavingId) return
    setChannelSettingsSavingId(channel.id)
    const { error } = await supabase.rpc('nexora_manage_community_channel', {
      _community_id: activeCommunityId,
      _channel_id: channel.id,
      _name: channel.name.trim(),
      _description: (channel.description || '').trim(),
      _type: channel.type,
      _position: Number(channel.position) || 0,
      _user_limit: Number(channel.user_limit) || 0,
      _bitrate: Number(channel.bitrate) || 64000
    })
    setChannelSettingsSavingId('')
    if (error) { setNotice(`Could not save channel: ${error.message}`); return }
    setNotice(`#${channel.name.trim()} saved.`)
  }

  async function duplicateManagedChannel(channel) {
    if (!activeCommunityId || !channel?.id || !canManageChannels) return
    const baseName = (channel.name || "channel").trim().slice(0, 34)
    const name = (baseName + "-copy").replace(/-+/g, "-")
    const { data, error } = await supabase.from("channels").insert({
      name, type: channel.type, created_by: session.user.id, community_id: activeCommunityId,
      category_id: channel.category_id || null, description: channel.description || "",
      position: (Number(channel.position) || 0) + 1, user_limit: Number(channel.user_limit) || 0,
      bitrate: Number(channel.bitrate) || 64000
    }).select().single()
    if (error) { setNotice("Could not duplicate channel: " + error.message); return }
    setChannels(current => [...current, data])
    setNotice("Channel #" + name + " duplicated.")
  }

  async function deleteManagedChannel(channel) {
    if (!activeCommunityId || !channel?.id || deleteChannelBusy) return
    setDeleteChannelConfirm(channel)
  }

  async function confirmDeleteManagedChannel() {
    const channel = deleteChannelConfirm
    if (!activeCommunityId || !channel?.id || deleteChannelBusy) return
    setDeleteChannelBusy(true)
    const { error } = await supabase.rpc('nexora_delete_community_channel', {
      _community_id: activeCommunityId,
      _channel_id: channel.id
    })
    setDeleteChannelBusy(false)
    if (error) { setNotice(`Could not delete channel: ${error.message}`); return }
    setChannels(current => current.filter(item => item.id !== channel.id))
    setDeleteChannelConfirm(null)
    setNotice(`#${channel.name} deleted.`)
  }

  async function saveCommunitySettings(event) {
    event.preventDefault()
    if (!isCommunityOwnerOrGlobalOwner) {
      setNotice('Only the community owner can change general server settings.')
      return
    }
    if (!activeCommunityId || communitySettingsSaving) return
    setCommunitySettingsSaving(true)
    const { error } = await supabase.rpc('update_community_settings', {
      _community_id: activeCommunityId,
      _name: communitySettings.name.trim(),
      _description: communitySettings.description,
      _icon_url: communitySettings.icon_url.trim(),
      _banner_url: communitySettings.banner_url.trim()
    })
    setCommunitySettingsSaving(false)
    if (error) {
      setNotice(`Could not save server settings: ${error.message}`)
      return
    }
    setCommunities(current => current.map(item => item.id === activeCommunityId ? {
      ...item,
      name: communitySettings.name.trim(),
      description: communitySettings.description,
      icon_url: communitySettings.icon_url.trim(),
      banner_url: communitySettings.banner_url.trim()
    } : item))
    setNotice('Server settings saved.')
  }

  async function updatePresenceStatus(nextStatus) {
    if (!session?.user?.id || !PRESENCE_STATUS_OPTIONS.some(option => option.value === nextStatus)) return
    const previousStatus = normalizePresenceStatus(profile?.status)
    if (nextStatus === previousStatus) { setAccountMenuOpen(false); return }
    setProfile(current => ({ ...current, status: nextStatus }))
    setAllMembers(current => current.map(member => member.id === session.user.id ? { ...member, status: nextStatus } : member))
    const { error } = await supabase.from('profiles').update({ status: nextStatus }).eq('id', session.user.id)
    if (error) {
      setProfile(current => ({ ...current, status: previousStatus }))
      setAllMembers(current => current.map(member => member.id === session.user.id ? { ...member, status: previousStatus } : member))
      setNotice(`Could not update your status: ${error.message}`)
      return
    }
    setAccountMenuOpen(false)
    setNotice(`Your status is now ${PRESENCE_STATUS_OPTIONS.find(option => option.value === nextStatus)?.label || 'updated'}.`)
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setNotice(error.message)
  }

  function getProfileServerTag(member) {
    const communityId = member?.profile_showcase?.selected_server_tag_community_id
    if (!communityId) return null
    return profileServerTagsByUser[member.id] || (member.id === session?.user?.id ? profileTagCommunities.find(item => item.id === communityId) || null : null)
  }

  async function joinCommunityFromProfileTag() {
    const tagCommunity = profileServerTagPreview
    if (!tagCommunity?.server_tag) return
    if (communities.some(item => item.id === tagCommunity.id)) {
      setActiveCommunityId(tagCommunity.id); setHomeMode(false); setMainView('channels'); setProfileServerTagPreview(null)
      return
    }
    const { data, error } = await supabase.rpc('nexora_join_community_by_server_tag', { _tag: tagCommunity.server_tag })
    if (error) { setNotice(error.message === 'Private Server' ? 'Private Server' : 'Could not join server: ' + error.message); return }
    const { data: joined, error: loadError } = await supabase.from('communities').select('*').eq('id', data).maybeSingle()
    if (loadError || !joined) { setNotice('You joined the server. Reopen Nexora to refresh your server list.'); setProfileServerTagPreview(null); return }
    setCommunities(current => current.some(item => item.id === joined.id) ? current : [...current, joined])
    setActiveCommunityId(joined.id); setHomeMode(false); setMainView('channels'); setProfileServerTagPreview(null); setNotice('You joined ' + joined.name + '.')
  }

  async function joinCommunityFromServerTag() {
    if (!communityServerTag?.server_tag) return
    const { data, error } = await supabase.rpc('nexora_join_community_by_server_tag', { _tag: communityServerTag.server_tag })
    if (error) { setNotice(error.message === 'Private Server' ? 'Private Server' : 'Could not join server: ' + error.message); return }
    const { data: joined, error: loadError } = await supabase.from('communities').select('*').eq('id', data).maybeSingle()
    if (loadError || !joined) { setNotice('You joined the server. Reopen Nexora to refresh your server list.'); setServerTagPreview(false); return }
    setCommunities(current => current.some(item => item.id === joined.id) ? current : [...current, joined])
    setActiveCommunityId(joined.id); setHomeMode(false); setMainView('channels'); setServerTagPreview(false); setNotice('You joined ' + joined.name + '.')
  }
  async function updateCommunityServerPrivacy(nextIsPublic) {
    if (!activeCommunityId || !isCommunityOwnerOrGlobalOwner || serverTagPrivacySaving) return
    const previousIsPublic = communityServerTag?.is_public !== false
    setCommunityServerTag(current => ({ ...(current || {}), is_public: nextIsPublic }))
    setServerTagPrivacySaving(true)
    const { error } = await supabase.rpc('nexora_set_community_publicity', { _community_id: activeCommunityId, _is_public: nextIsPublic })
    setServerTagPrivacySaving(false)
    if (error) {
      setCommunityServerTag(current => ({ ...(current || {}), is_public: previousIsPublic }))
      setNotice('Could not update server privacy: ' + error.message)
      return
    }
    setNotice(nextIsPublic ? 'Server is now public.' : 'Server is now private. Its tag preview will show Private Server.')
  }

  async function saveCommunityServerTag() {
    if (!activeCommunityId || !isCommunityOwnerOrGlobalOwner || serverTagSaving) return
    const normalizedTag = serverTagDraft.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (normalizedTag.length !== 4) { setNotice('Enter exactly four letters or numbers for your server tag.'); return }
    setServerTagSaving(true)
    const { error } = await supabase.rpc('nexora_set_community_server_tag', { _community_id: activeCommunityId, _tag: normalizedTag, _icon_url: serverTagIconDraft })
    setServerTagSaving(false)
    if (error) { setNotice('Could not save server tag: ' + error.message); return }
    setCommunityServerTag(current => ({ ...(current || {}), server_tag: normalizedTag, server_tag_icon_url: serverTagIconDraft }))
    setNotice('Server tag saved.')
  }
  async function refreshElevateBoosts() {
    const { data, error } = await supabase.from('nexora_elevate_active_boosts')
      .select('id, user_id, source, community_id, granted_by, last_transferred_at, transfer_available_at, created_at')
      .order('created_at', { ascending: true })
    if (error) throw error
    setElevateBoosts(data || [])
  }

  async function transferElevateBoost(boostId, destinationCommunityId = activeCommunityId) {
    if (!destinationCommunityId || elevateLoading) return
    setElevateLoading(true)
    try {
      const { error } = await supabase.rpc('nexora_elevate_transfer_boost', { _boost_id: boostId, _community_id: destinationCommunityId })
      if (error) throw error
      await refreshElevateBoosts()
      const destination = communities.find(community => community.id === destinationCommunityId)
      setNotice(`Your boost is now supporting ${destination?.name || 'the selected server'}.`)
    } catch (error) {
      setNotice(`Could not transfer boost: ${error.message || 'Unknown error'}`)
    } finally { setElevateLoading(false) }
  }

  async function manageElevateAdminBoost(grant) {
    if (!['owner', 'admin'].includes(userRole) || !elevateAdminTargetUserId || elevateAdminBusy) return
    setElevateAdminBusy(true)
    try {
      const { error } = await supabase.rpc('nexora_admin_manage_elevate_boost', { _target_user_id: elevateAdminTargetUserId, _grant: grant })
      if (error) throw error
      await refreshElevateBoosts()
      const target = allMembers.find(member => member.id === elevateAdminTargetUserId)
      setNotice(grant ? `Granted an admin Elevate boost to ${target?.display_name || 'this member'}.` : `Removed an admin-granted Elevate boost from ${target?.display_name || 'this member'}.`)
    } catch (error) {
      setNotice(`Could not ${grant ? 'grant' : 'remove'} Elevate boost: ${error.message || 'Unknown error'}`)
    } finally { setElevateAdminBusy(false) }
  }

  async function signOutOtherSessions() {
    if (securitySessionBusy) return
    setSecuritySessionBusy(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' })
      if (error) throw error
      setNotice('All other active sessions have been signed out. This device remains signed in.')
    } catch (error) {
      setNotice(`Could not sign out other sessions: ${error.message || 'Unknown error'}`)
    } finally {
      setSecuritySessionBusy(false)
    }
  }

  async function managePremiumMembership(active) {
    if (!['owner', 'admin'].includes(userRole)) {
      setNotice('Only Nexora Owner and Admin accounts can manage memberships.')
      return
    }
    if (!premiumTargetUserId || premiumMembershipBusy) return
    setPremiumMembershipBusy(true)
    try {
      const { error } = await supabase.rpc('nexora_admin_set_membership', {
        _target_user_id: premiumTargetUserId,
        _plan: premiumSelectedPlan,
        _active: active
      })
      if (error) throw error
      const { data, error: loadError } = await supabase
        .from('nexora_memberships')
        .select('user_id, plan, status, source, granted_by, starts_at, expires_at, updated_at')
        .order('updated_at', { ascending: false })
      if (loadError) throw loadError
      const rows = data || []
      setPremiumMemberships(rows)
      setPremiumMembership(rows.find(item => item.user_id === session.user.id) || null)
      const target = allMembers.find(item => item.id === premiumTargetUserId)
      setNotice(active
        ? `${target?.display_name || 'Member'} now has Nexora ${premiumSelectedPlan === 'plus_max' ? 'Plus Max' : 'Plus'}.`
        : `${target?.display_name || 'Member'}'s Nexora Plus membership was revoked.`)
    } catch (error) {
      setNotice(`Could not update Nexora Plus membership: ${error.message || 'Unknown error'}`)
    } finally {
      setPremiumMembershipBusy(false)
    }
  }

  async function signOutEverywhere() {
    if (securitySessionBusy) return
    setSecuritySessionBusy(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'global' })
      if (error) throw error
      setNotice('You have been signed out of all devices.')
    } catch (error) {
      setNotice(`Could not sign out of all devices: ${error.message || 'Unknown error'}`)
    } finally {
      setSecuritySessionBusy(false)
    }
  }

  async function changeAccountPassword(event) {
    event.preventDefault()
    setSecurityPasswordError('')
    setSecurityPasswordMessage('')
    if (securityPasswordNew.length < 8) {
      setSecurityPasswordError('Your new password must be at least 8 characters long.')
      return
    }
    if (securityPasswordNew !== securityPasswordConfirm) {
      setSecurityPasswordError('The new passwords do not match.')
      return
    }
    if (!session?.user?.email) {
      setSecurityPasswordError('Your signed-in email address is unavailable. Please sign in again.')
      return
    }
    setSecurityPasswordBusy(true)
    try {
      const { error: verificationError } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password: securityPasswordCurrent
      })
      if (verificationError) throw new Error('Your current password is incorrect. Please try again.')
      const { error } = await supabase.auth.updateUser({ password: securityPasswordNew })
      if (error) throw error
      setSecurityPasswordCurrent('')
      setSecurityPasswordNew('')
      setSecurityPasswordConfirm('')
      setSecurityPasswordMessage('Your password has been updated successfully.')
    } catch (error) {
      setSecurityPasswordError(error.message || 'Could not update your password. Please try again.')
    } finally {
      setSecurityPasswordBusy(false)
    }
  }

  async function changeAccountEmail(event) {
    event.preventDefault()
    setSecurityEmailError('')
    setSecurityEmailMessage('')
    const nextEmail = securityEmailNew.trim().toLowerCase()
    if (nextEmail !== securityEmailConfirm.trim().toLowerCase()) {
      setSecurityEmailError('The new email addresses do not match.')
      return
    }
    if (nextEmail === session?.user?.email?.toLowerCase()) {
      setSecurityEmailError('Your new email must be different from your current email.')
      return
    }
    if (!session?.user?.email) {
      setSecurityEmailError('Your signed-in email address is unavailable. Please sign in again.')
      return
    }
    setSecurityEmailBusy(true)
    try {
      const { error: verificationError } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password: securityEmailCurrentPassword
      })
      if (verificationError) throw new Error('Your current password is incorrect. Please try again.')
      const { error } = await supabase.auth.updateUser({ email: nextEmail })
      if (error) throw error
      setSecurityEmailCurrentPassword('')
      setSecurityEmailNew('')
      setSecurityEmailConfirm('')
      setSecurityEmailMessage('Confirmation instructions have been sent. Your sign-in email will change after you complete the confirmation process.')
    } catch (error) {
      setSecurityEmailError(error.message || 'Could not request an email change. Please try again.')
    } finally {
      setSecurityEmailBusy(false)
    }
  }


  useEffect(() => {
    try { localStorage.setItem('nexora-voice-audio-settings', JSON.stringify(voiceAudioSettings)) } catch {}
    if (voiceInputGainRef.current) voiceInputGainRef.current.gain.value = Math.max(0, Math.min(2, Number(voiceAudioSettings.inputVolume) / 100))
  }, [voiceAudioSettings])

  async function refreshAudioDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return
    setAudioDevicesLoading(true)
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setAudioInputDevices(devices.filter(device => device.kind === 'audioinput'))
      setAudioOutputDevices(devices.filter(device => device.kind === 'audiooutput'))
    } catch (error) {
      setVoiceSettingsError(`Could not list audio devices: ${error.message || 'Unknown error'}`)
    } finally { setAudioDevicesLoading(false) }
  }

  useEffect(() => {
    if (mainView !== 'voice-settings') return
    refreshAudioDevices()
    const onDeviceChange = () => refreshAudioDevices()
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange)
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange)
      stopMicrophoneTest()
    }
  }, [mainView])

  function updateVoiceAudioSetting(key, value) {
    setVoiceAudioSettings(current => ({ ...current, [key]: value }))
    setVoiceSettingsError('')
  }

  useEffect(() => {
    try { localStorage.setItem('nexora-notification-settings', JSON.stringify(notificationSettings)) } catch {}
  }, [notificationSettings])

  function updateNotificationSetting(key, value) {
    setNotificationSettings(current => ({ ...current, [key]: value }))
  }

  function playMessageNotificationSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    let context
    try {
      context = new AudioContextClass()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(740, context.currentTime)
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.linearRampToValueAtTime(0.045, context.currentTime + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.19)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.onended = () => context.close().catch(() => {})
      oscillator.start()
      oscillator.stop(context.currentTime + 0.2)
      context.resume().catch(() => {})
    } catch {
      context?.close?.().catch(() => {})
    }
  }

  async function enableDesktopNotifications() {
    if (typeof window !== 'undefined' && typeof window.nexoraDesktop?.showNotification === 'function') {
      try {
        const result = await window.nexoraDesktop.showNotification({
          title: 'Nexora notification test',
          body: 'This is a test of Windows desktop notifications.'
        })
        if (!result?.ok) throw new Error(result?.error || 'Windows did not confirm that the notification was displayed.')
        setNotificationPermission('granted')
        updateNotificationSetting('desktopNotifications', true)
        setNotice(result.message || 'Windows confirmed that the notification was displayed.')
      } catch (error) {
        setNotice(`Could not enable Windows notifications: ${error.message || 'Notification setup failed'}`)
      }
      return
    }
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported')
      setNotice('Desktop notifications are not supported in this environment.')
      return
    }
    if (Notification.permission === 'denied') {
      setNotificationPermission('denied')
      setNotice('Notifications are blocked by your browser or desktop settings. Allow them there, then try again.')
      return
    }
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      setNotificationPermission(permission)
      if (permission === 'granted') {
        updateNotificationSetting('desktopNotifications', true)
        setNotice('Desktop notifications enabled.')
      } else {
        setNotice('Desktop notification permission was not granted.')
      }
    } catch (error) {
      setNotice(`Could not enable desktop notifications: ${error.message || 'Permission request failed'}`)
    }
  }

  function notifyIncomingMessage(kind, row) {
    if (!row || profile?.status === 'dnd') return
    const isDm = kind === 'dm'
    const senderId = isDm ? row.sender_id : row.user_id
    if (!senderId || senderId === session?.user?.id) return
    const messageText = String(row.content || '')
    const isMention = !isDm && messageText.includes(`<@${session?.user?.id}>`)
    if (isDm ? !notificationSettings.directMessages : (!notificationSettings.serverMessages && !(isMention && notificationSettings.mentions))) return
    const isCurrentConversation = isDm
      ? activeDm?.id === row.conversation_id && mainView !== 'voice-settings'
      : activeChannel === row.channel_id && mainView !== 'voice-settings'
    const isAway = document.hidden || !document.hasFocus()
    if (isCurrentConversation && !isAway) return

    const hasNativeDesktopNotifications = typeof window.nexoraDesktop?.showNotification === 'function'
    if (notificationSettings.messageSounds && !hasNativeDesktopNotifications) playMessageNotificationSound()

    if (notificationSettings.desktopNotifications && isAway && (hasNativeDesktopNotifications || (typeof Notification !== 'undefined' && Notification.permission === 'granted'))) {
      let title = 'New message'
      if (isDm) {
        const conversation = dmConversations.find(item => item.id === row.conversation_id)
        const otherUserId = conversation ? (conversation.user_one === session?.user?.id ? conversation.user_two : conversation.user_one) : senderId
        const sender = allMembers.find(member => member.id === senderId) || allMembers.find(member => member.id === otherUserId)
        title = sender?.display_name || 'New direct message'
      } else {
        const channel = channels.find(item => item.id === row.channel_id)
        const sender = allMembers.find(member => member.id === senderId)
        title = isMention ? `You were mentioned in #${channel?.name || 'server'}` : `${sender?.display_name || 'Someone'} in #${channel?.name || 'server'}`
      }
      const body = String(row.content || 'Sent a message').replace(/<@([^>]+)>/g, (_, memberId) => '@' + (allMembers.find(member => member.id === memberId)?.display_name || 'member')).slice(0, 140)
      window.dispatchEvent(new CustomEvent('nexora:desktop-notification', { detail: { id: row.id, title, body, kind: isDm ? 'dm' : isMention ? 'mention' : 'message', conversationId: isDm ? row.conversation_id : null, channelId: !isDm ? row.channel_id : null } }))
      try {
        if (typeof window.nexoraDesktop?.showNotification === 'function') {
          window.nexoraDesktop.showNotification({
            title,
            body,
            kind: isDm ? 'dm' : isMention ? 'mention' : 'message',
            conversationId: isDm ? row.conversation_id : null,
            channelId: !isDm ? row.channel_id : null,
            silent: !notificationSettings.messageSounds
          }).then(result => {
            if (!result?.ok) setNotice(`Windows notification failed: ${result?.error || 'The notification was not confirmed.'}`)
          }).catch(error => {
            setNotice(`Windows notification failed: ${error?.message || 'The notification request could not be completed.'}`)
          })
        } else if (typeof Notification !== 'undefined') {
          const desktopNotification = new Notification(title, { body, tag: `nexora-${kind}-${row.id}` })
          desktopNotification.onclick = () => window.focus()
        }
      } catch {}
    }
  }

  useEffect(() => {
    if (!session?.user?.id) return undefined
    const channel = supabase.channel(`nexora-friend-request-notifications-${session.user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_requests', filter: `friend_id=eq.${session.user.id}` }, payload => {
        const request = payload.new
        if (!request || request.status !== 'pending' || profile?.status === 'dnd' || !notificationSettings.friendRequests) return
        if (!document.hidden && document.hasFocus()) return
        const sender = allMembers.find(member => member.id === request.user_id)
        const title = 'New friend request'
        const body = `${sender?.display_name || 'Someone'} sent you a friend request.`
        if (typeof window.nexoraDesktop?.showNotification === 'function' && notificationSettings.desktopNotifications) {
          window.nexoraDesktop.showNotification({ title, body, kind: 'friend_request', silent: !notificationSettings.messageSounds })
            .catch(error => setNotice(`Friend request notification failed: ${error?.message || 'Unknown error'}`))
        } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && notificationSettings.desktopNotifications) {
          const notification = new Notification(title, { body })
          notification.onclick = () => { window.focus(); setHomeMode(true); setMainView('friends') }
        }
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session?.user?.id, notificationSettings, allMembers, profile?.status])

  useEffect(() => {
    if (!session?.user?.id) return undefined
    let cancelled = false
    const notificationChannel = supabase.channel(`nexora-notifications-${session.user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        if (!cancelled) notifyIncomingMessage('channel', payload.new)
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, payload => {
        if (!cancelled) notifyIncomingMessage('dm', payload.new)
      })
      .subscribe()
    return () => {
      cancelled = true
      supabase.removeChannel(notificationChannel)
    }
  }, [session?.user?.id, notificationSettings, activeDm?.id, activeChannel, mainView, dmConversations, channels, allMembers, profile?.status])

  useEffect(() => {
    const desktop = window.nexoraDesktop
    if (!desktop?.onNotificationClick) return undefined
    return desktop.onNotificationClick(payload => {
      if (payload?.kind === 'friend_request') {
        setHomeMode(true)
        setMainView('friends')
        setActiveDm(null)
        return
      }
      if (payload?.kind === 'mention' && payload.channelId) {
        setHomeMode(false)
        setMainView('channels')
        setActiveChannel(payload.channelId)
        return
      }
      if (payload?.kind !== 'dm' || !payload.conversationId) return
      const conversation = dmConversations.find(item => item.id === payload.conversationId)
      setHomeMode(true)
      setMainView('dm')
      if (conversation?.status === 'pending' && conversation.requested_by !== session?.user?.id) {
        setDmTab('requests')
      } else {
        setDmTab('messages')
      }
      if (conversation) {
        setActiveDm(conversation)
        setPendingNotificationConversationId('')
      } else {
        setPendingNotificationConversationId(payload.conversationId)
      }
    })
  }, [dmConversations, session?.user?.id])

  useEffect(() => {
    if (!pendingNotificationConversationId) return
    const conversation = dmConversations.find(item => item.id === pendingNotificationConversationId)
    if (!conversation) return
    setActiveDm(conversation)
    setDmTab(conversation.status === 'pending' && conversation.requested_by !== session?.user?.id ? 'requests' : 'messages')
    setPendingNotificationConversationId('')
  }, [pendingNotificationConversationId, dmConversations, session?.user?.id])

  async function createConfiguredVoiceInput() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is not available in this environment.')
    const constraints = {
      echoCancellation: Boolean(voiceAudioSettings.echoCancellation),
      noiseSuppression: Boolean(voiceAudioSettings.noiseSuppression),
      autoGainControl: Boolean(voiceAudioSettings.autoGainControl),
      latency: 0
    }
    if (voiceAudioSettings.inputDeviceId && voiceAudioSettings.inputDeviceId !== 'default') {
      constraints.deviceId = { exact: voiceAudioSettings.inputDeviceId }
    }
    const rawStream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false })
    rawStream.getAudioTracks().forEach(track => { track.contentHint = 'speech' })
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return { stream: rawStream, rawStream, context: null, gain: null }
    const context = new AudioContextClass({ latencyHint: 'interactive' })
    const source = context.createMediaStreamSource(rawStream)
    const gain = context.createGain()
    const destination = context.createMediaStreamDestination()
    gain.gain.value = Math.max(0, Math.min(2, Number(voiceAudioSettings.inputVolume) / 100))
    source.connect(gain)
    gain.connect(destination)
    await context.resume().catch(() => {})
    return { stream: destination.stream, rawStream, context, gain }
  }

  async function applyVoiceAudioSettings() {
    setVoiceSettingsApplying(true)
    setVoiceSettingsError('')
    try {
      if (joinedVoiceChannelId) {
        const nextCapture = await createConfiguredVoiceInput()
        const nextTrack = nextCapture.stream.getAudioTracks()[0]
        if (!nextTrack) throw new Error('The selected microphone did not provide an audio track.')
        const oldRaw = voiceRawStreamRef.current
        const oldContext = voiceInputAudioContextRef.current
        voiceRawStreamRef.current = nextCapture.rawStream
        voiceInputAudioContextRef.current = nextCapture.context
        voiceInputGainRef.current = nextCapture.gain
        setVoiceLocalStream(nextCapture.stream)
        oldRaw?.getTracks().forEach(track => track.stop())
        oldContext?.close().catch(() => {})
        setNotice('Voice settings applied to your active microphone.')
      } else {
        setNotice('Voice settings saved. They will be used the next time you join a voice room.')
      }
      await refreshAudioDevices()
    } catch (error) {
      setVoiceSettingsError(error.message || 'Could not apply voice settings.')
    } finally { setVoiceSettingsApplying(false) }
  }

  async function startMicrophoneTest() {
    try {
      let stream = voiceLocalStream
      if (!stream) {
        const constraints = { echoCancellation: Boolean(voiceAudioSettings.echoCancellation), noiseSuppression: Boolean(voiceAudioSettings.noiseSuppression), autoGainControl: Boolean(voiceAudioSettings.autoGainControl) }
        if (voiceAudioSettings.inputDeviceId && voiceAudioSettings.inputDeviceId !== 'default') constraints.deviceId = { exact: voiceAudioSettings.inputDeviceId }
        stream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false })
        micTestOwnedStreamRef.current = stream
      }
      setMicTestStream(stream)
      setMicTestRunning(true)
      setVoiceSettingsError('')
      await refreshAudioDevices()
    } catch (error) {
      setVoiceSettingsError(`Microphone test failed: ${error.message || 'Permission denied'}`)
    }
  }

  function stopMicrophoneTest() {
    if (micTestOwnedStreamRef.current) {
      micTestOwnedStreamRef.current.getTracks().forEach(track => track.stop())
      micTestOwnedStreamRef.current = null
    }
    setMicTestStream(null)
    setMicTestRunning(false)
    setMicTestLevel(0)
  }

  useEffect(() => {
    if (!micTestStream || !micTestRunning) return undefined
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return undefined
    let context
    try {
      context = new AudioContextClass({ latencyHint: 'interactive' })
      const source = context.createMediaStreamSource(micTestStream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)
      const samples = new Uint8Array(analyser.fftSize)
      const measure = () => {
        analyser.getByteTimeDomainData(samples)
        let energy = 0
        for (let index = 0; index < samples.length; index++) {
          const value = (samples[index] - 128) / 128
          energy += value * value
        }
        const rms = Math.sqrt(energy / samples.length)
        setMicTestLevel(Math.min(100, Math.round(rms * 360)))
        micTestAnimationRef.current = requestAnimationFrame(measure)
      }
      context.resume().catch(() => {})
      measure()
    } catch (error) { setVoiceSettingsError(`Microphone meter unavailable: ${error.message || 'Audio error'}`) }
    return () => {
      if (micTestAnimationRef.current) cancelAnimationFrame(micTestAnimationRef.current)
      context?.close().catch(() => {})
    }
  }, [micTestStream, micTestRunning])

  async function testSpeakers() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) { setVoiceSettingsError('Speaker testing is not supported in this environment.'); return }
    let context
    try {
      context = new AudioContextClass({ latencyHint: 'interactive' })
      const destination = context.createMediaStreamDestination()
      const testAudio = new Audio()
      testAudio.srcObject = destination.stream
      testAudio.volume = 1
      if (voiceAudioSettings.outputDeviceId !== 'default') {
        if (typeof testAudio.setSinkId !== 'function') throw new Error('Selecting a separate speaker is not supported by this environment.')
        await testAudio.setSinkId(voiceAudioSettings.outputDeviceId)
      }
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = 440
      gain.gain.value = Math.max(0, Math.min(1, Number(voiceAudioSettings.outputVolume) / 100)) * 0.18
      oscillator.connect(gain)
      gain.connect(destination)
      await context.resume()
      await testAudio.play()
      oscillator.start()
      oscillator.stop(context.currentTime + 0.65)
      oscillator.onended = () => {
        testAudio.pause()
        testAudio.srcObject = null
        context.close().catch(() => {})
      }
      setVoiceSettingsError('')
    } catch (error) {
      context?.close().catch(() => {})
      setVoiceSettingsError(`Speaker test failed: ${error.message || 'Could not play test tone'}`)
    }
  }

  useEffect(() => {
    voiceAudioElementsRef.current.forEach(element => {
      element.volume = Math.max(0, Math.min(1, Number(voiceAudioSettings.outputVolume) / 100))
      if (typeof element.setSinkId === 'function' && element.dataset.sinkId !== voiceAudioSettings.outputDeviceId) {
        element.setSinkId(voiceAudioSettings.outputDeviceId === 'default' ? '' : voiceAudioSettings.outputDeviceId)
          .then(() => { element.dataset.sinkId = voiceAudioSettings.outputDeviceId })
          .catch(error => setVoiceSettingsError(`Could not select speaker: ${error.message || 'Unsupported device'}`))
      }
    })
  }, [voiceAudioSettings.outputDeviceId, voiceAudioSettings.outputVolume, remoteVoiceStreams])

  // Keep the locally captured microphone track disabled while muted/deafened.
  useEffect(() => {
    if (!voiceLocalStream) return
    voiceLocalStream.getAudioTracks().forEach(track => {
      track.enabled = !voiceMicMuted && !voiceDeafened
    })
  }, [voiceLocalStream, voiceMicMuted, voiceDeafened])

  // Detect actual microphone activity for the Discord-style speaking ring.
  useEffect(() => {
    if (!voiceLocalStream || voiceMicMuted || voiceDeafened) {
      setVoiceIsSpeaking(false)
      return undefined
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return undefined

    let audioContext
    let animationFrame = 0
    let wasSpeaking = false
    try {
      audioContext = new AudioContextClass({ latencyHint: 'interactive' })
      const source = audioContext.createMediaStreamSource(voiceLocalStream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.35
      source.connect(analyser)
      const samples = new Uint8Array(analyser.fftSize)

      const detect = () => {
        analyser.getByteTimeDomainData(samples)
        let energy = 0
        for (let i = 0; i < samples.length; i++) {
          const value = (samples[i] - 128) / 128
          energy += value * value
        }
        const rms = Math.sqrt(energy / samples.length)
        const speaking = wasSpeaking ? rms > 0.022 : rms > 0.038
        if (speaking !== wasSpeaking) {
          wasSpeaking = speaking
          setVoiceIsSpeaking(speaking)
        }
        animationFrame = window.requestAnimationFrame(detect)
      }
      audioContext.resume().catch(() => {})
      detect()
    } catch (error) {
      console.warn('Voice activity detection unavailable:', error)
    }

    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)
      audioContext?.close().catch(() => {})
      setVoiceIsSpeaking(false)
    }
  }, [voiceLocalStream, voiceMicMuted, voiceDeafened])

  // Stop microphone capture if the app unmounts.
  useEffect(() => () => {
    voiceLocalStream?.getTracks().forEach(track => track.stop())
  }, [voiceLocalStream])

  useEffect(() => () => {
    voiceRawStreamRef.current?.getTracks().forEach(track => track.stop())
    voiceInputAudioContextRef.current?.close().catch(() => {})
    if (micTestOwnedStreamRef.current) micTestOwnedStreamRef.current.getTracks().forEach(track => track.stop())
  }, [])

  useEffect(() => {
    voiceLocalStreamRef.current = voiceLocalStream
    voicePeerConnectionsRef.current.forEach(connection => {
      const audioTrack = voiceLocalStream?.getAudioTracks?.()[0] || null
      const sender = connection.getSenders().find(item => item.track?.kind === 'audio')
      if (sender) sender.replaceTrack(audioTrack).catch(() => {})
      else if (audioTrack) connection.addTrack(audioTrack, voiceLocalStream)
    })
  }, [voiceLocalStream])

  function closeVoicePeer(peerId) {
    const connection = voicePeerConnectionsRef.current.get(peerId)
    if (connection) {
      connection.onicecandidate = null
      connection.ontrack = null
      connection.onconnectionstatechange = null
      connection.close()
      voicePeerConnectionsRef.current.delete(peerId)
    }
    voiceOfferStartedRef.current.delete(peerId)
    setRemoteVoiceStreams(current => {
      if (!current[peerId]) return current
      const next = { ...current }
      delete next[peerId]
      return next
    })
  }

  function closeAllVoicePeers() {
    voicePeerConnectionsRef.current.forEach(connection => connection.close())
    voicePeerConnectionsRef.current.clear()
    voiceOfferStartedRef.current.clear()
    setRemoteVoiceStreams({})
  }

  function applyPendingVoiceMembershipOverrides(roomId, members) {
    const now = Date.now()
    const next = new Map(members.map(member => [member.user_id, member]))
    for (const [key, override] of voiceMembershipOverridesRef.current) {
      if (!key.startsWith(`${roomId}:`)) continue
      if (override.expiresAt <= now) {
        voiceMembershipOverridesRef.current.delete(key)
        continue
      }
      if (override.action === 'left') next.delete(override.userId)
      else if (override.member) next.set(override.userId, override.member)
    }
    return Array.from(next.values())
  }

  function applyVoiceMembershipEvent(payload, roomId = joinedVoiceChannelId) {
    if (!roomId || !payload?.action) return
    const userId = payload.user_id || payload.member?.user_id
    if (!userId) return
    voiceMembershipOverridesRef.current.set(`${roomId}:${userId}`, {
      action: payload.action,
      userId,
      member: payload.action === 'joined' ? payload.member : null,
      expiresAt: Date.now() + 5000
    })
    setVoiceMembers(current => {
      const filtered = current.filter(member => member.user_id !== userId)
      return payload.action === 'joined' && payload.member ? [...filtered, payload.member] : filtered
    })
    setVoiceMembersByChannel(current => {
      const filtered = (current[roomId] || []).filter(member => member.user_id !== userId)
      return {
        ...current,
        [roomId]: payload.action === 'joined' && payload.member ? [...filtered, payload.member] : filtered
      }
    })
  }

  // Apply lightweight voice-status broadcasts without re-tracking Presence.
  function applyVoiceMemberStatus(payload, roomId = joinedVoiceChannelId) {
    if (!payload?.user_id || !roomId) return
    const patch = {
      mic_muted: Boolean(payload.mic_muted),
      deafened: Boolean(payload.deafened),
      is_speaking: Boolean(payload.is_speaking)
    }
    // Broadcast status is newer than the last Presence snapshot, so keep it as the source of truth.
    voiceStatusOverridesRef.current.set(`${roomId}:${payload.user_id}`, patch)
    setVoiceMembers(current => current.map(member =>
      member.user_id === payload.user_id ? { ...member, ...patch } : member
    ))
    setVoiceMembersByChannel(current => ({
      ...current,
      [roomId]: (current[roomId] || []).map(member =>
        member.user_id === payload.user_id ? { ...member, ...patch } : member
      )
    }))
  }

  function logVoiceTiming(phase, peerId, details = {}) {
    const timing = voiceJoinTimingRef.current
    if (!timing) return
    console.info(`[Nexora Voice Timing] ${phase}`, {
      channelId: timing.channelId,
      ...(peerId ? { peerId } : {}),
      elapsedMs: Math.round(performance.now() - timing.startedAt),
      ...details
    })
  }

  async function sendVoiceSignal(targetUserId, signal) {
    logVoiceTiming('Signal send started', targetUserId, { signalType: signal?.signalType })
    const channel = voicePresenceChannelRef.current
    const from = session?.user?.id
    if (!channel || !from || !targetUserId) return
    const sendStartedAt = performance.now()
    const { error } = await channel.send({
      type: 'broadcast',
      event: 'webrtc-signal',
      payload: { from, to: targetUserId, diagnosticSentAt: Date.now(), ...signal }
    })
    if (error) setNotice(`Voice signaling failed: ${error.message}`)
    else logVoiceTiming('Signal send completed', targetUserId, {
      signalType: signal?.signalType,
      phaseDurationMs: Math.round(performance.now() - sendStartedAt)
    })
  }

  function createVoicePeerConnection(peerUserId) {
    const existing = voicePeerConnectionsRef.current.get(peerUserId)
    if (existing) return existing

    const peerConnectionStartedAt = performance.now()
    const connection = new RTCPeerConnection({
      // Pre-gather ICE candidates while the offer/answer is being prepared.
      // This can reduce the time between signaling and the first usable path.
      iceCandidatePoolSize: 2,
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    })
    logVoiceTiming('Peer connection created', peerUserId, {
      phaseDurationMs: Math.round(performance.now() - peerConnectionStartedAt)
    })

    const localStream = voiceLocalStreamRef.current
    if (localStream) {
      const trackSetupStartedAt = performance.now()
      const audioTracks = localStream.getAudioTracks()
      audioTracks.forEach(track => connection.addTrack(track, localStream))
      logVoiceTiming('Local audio tracks attached', peerUserId, {
        trackCount: audioTracks.length,
        phaseDurationMs: Math.round(performance.now() - trackSetupStartedAt)
      })
    }

    connection.pendingIceCandidates = []

    connection.onicecandidate = event => {
      if (event.candidate) {
        if (!connection.firstIceCandidateLogged) {
          connection.firstIceCandidateLogged = true
          logVoiceTiming('First local ICE candidate', peerUserId, { candidateType: event.candidate.type, protocol: event.candidate.protocol })
        }
        sendVoiceSignal(peerUserId, { signalType: 'ice', candidate: event.candidate.toJSON() })
      } else {
        logVoiceTiming('ICE candidate gathering completed', peerUserId)
      }
    }

    connection.onicegatheringstatechange = () => {
      logVoiceTiming('ICE gathering state changed', peerUserId, { state: connection.iceGatheringState })
    }

    connection.oniceconnectionstatechange = () => {
      logVoiceTiming('ICE connection state changed', peerUserId, { state: connection.iceConnectionState })
    }

    connection.ontrack = event => {
      // Ask supported browsers not to add unnecessary playout buffering.
      try { if ('playoutDelayHint' in event.receiver) event.receiver.playoutDelayHint = 0 } catch {}
      // A peer may add a track without associating a MediaStream. In that case
      // RTCTrackEvent.streams is empty, but the track is still playable.
      const stream = event.streams?.[0] || (event.track ? new MediaStream([event.track]) : null)
      if (stream) {
        const timing = voiceJoinTimingRef.current
        if (timing && !timing.firstRemoteAudioLogged) {
          timing.firstRemoteAudioLogged = true
          console.info('[Nexora Voice Timing] First remote audio track', { channelId: timing.channelId, peerId: peerUserId, elapsedMs: Math.round(performance.now() - timing.startedAt) })
        }
        setRemoteVoiceStreams(current => ({ ...current, [peerUserId]: stream }))
      }
    }

    connection.onconnectionstatechange = () => {
      const timing = voiceJoinTimingRef.current
      if (timing && connection.connectionState === 'connected') console.info('[Nexora Voice Timing] WebRTC peer connected', { channelId: timing.channelId, peerId: peerUserId, elapsedMs: Math.round(performance.now() - timing.startedAt) })
      if (connection.connectionState === 'failed' || connection.connectionState === 'closed') {
        closeVoicePeer(peerUserId)
      }
    }

    voicePeerConnectionsRef.current.set(peerUserId, connection)
    return connection
  }

  async function startVoiceOffer(peerUserId) {
    if (!session?.user?.id || session.user.id.localeCompare(peerUserId) >= 0) return
    if (voiceOfferStartedRef.current.has(peerUserId)) return
    voiceOfferStartedRef.current.add(peerUserId)
    try {
      logVoiceTiming('Offer creation started', peerUserId)
      const connection = createVoicePeerConnection(peerUserId)
      if (connection.signalingState !== 'stable') return
      const offerStartedAt = performance.now()
      const offer = await connection.createOffer()
      logVoiceTiming('Offer created', peerUserId, {
        phaseDurationMs: Math.round(performance.now() - offerStartedAt)
      })
      const localDescriptionStartedAt = performance.now()
      await connection.setLocalDescription(offer)
      logVoiceTiming('Local offer description set', peerUserId, {
        iceGatheringState: connection.iceGatheringState,
        phaseDurationMs: Math.round(performance.now() - localDescriptionStartedAt)
      })
      await sendVoiceSignal(peerUserId, { signalType: 'offer', description: connection.localDescription.toJSON() })
    } catch (error) {
      voiceOfferStartedRef.current.delete(peerUserId)
      setNotice(`Could not start voice connection: ${error.message || 'Unknown error'}`)
    }
  }

  async function flushVoiceIceCandidates(connection) {
    const queued = connection.pendingIceCandidates || []
    connection.pendingIceCandidates = []
    for (const candidate of queued) {
      await connection.addIceCandidate(new RTCIceCandidate(candidate))
    }
  }

  async function handleVoiceSignal(payload) {
    if (!payload || payload.to !== session?.user?.id || !payload.from || payload.from === session?.user?.id) return
    const signalTransitMs = Number.isFinite(payload.diagnosticSentAt)
      ? Date.now() - payload.diagnosticSentAt
      : null
    logVoiceTiming('Signal received', payload.from, {
      signalType: payload.signalType,
      approximateTransitMs: signalTransitMs
    })
    try {
      const connection = createVoicePeerConnection(payload.from)
      if (payload.signalType === 'offer' && payload.description) {
        const remoteOfferStartedAt = performance.now()
        await connection.setRemoteDescription(new RTCSessionDescription(payload.description))
        logVoiceTiming('Remote offer applied', payload.from, {
          phaseDurationMs: Math.round(performance.now() - remoteOfferStartedAt)
        })
        await flushVoiceIceCandidates(connection)
        const answerStartedAt = performance.now()
        const answer = await connection.createAnswer()
        logVoiceTiming('Answer created', payload.from, {
          phaseDurationMs: Math.round(performance.now() - answerStartedAt)
        })
        const localAnswerStartedAt = performance.now()
        await connection.setLocalDescription(answer)
        logVoiceTiming('Local answer description set', payload.from, {
          iceGatheringState: connection.iceGatheringState,
          phaseDurationMs: Math.round(performance.now() - localAnswerStartedAt)
        })
        await sendVoiceSignal(payload.from, { signalType: 'answer', description: connection.localDescription.toJSON() })
      } else if (payload.signalType === 'answer' && payload.description) {
        if (connection.signalingState === 'have-local-offer') {
          const remoteAnswerStartedAt = performance.now()
          await connection.setRemoteDescription(new RTCSessionDescription(payload.description))
          logVoiceTiming('Remote answer applied', payload.from, {
            phaseDurationMs: Math.round(performance.now() - remoteAnswerStartedAt)
          })
          await flushVoiceIceCandidates(connection)
        }
      } else if (payload.signalType === 'ice' && payload.candidate) {
        if (connection.remoteDescription) {
          await connection.addIceCandidate(new RTCIceCandidate(payload.candidate))
        } else {
          connection.pendingIceCandidates ||= []
          connection.pendingIceCandidates.push(payload.candidate)
        }
      }
    } catch (error) {
      setNotice(`Voice connection error: ${error.message || 'Could not negotiate audio'}`)
    }
  }

  // Observe every voice room in the active community without joining it.
  // Observers subscribe to Presence but never call track(), so they do not appear as room members.
  useEffect(() => {
    if (!session?.user?.id || !activeCommunityId) {
      setVoiceMembersByChannel({})
      return undefined
    }

    const roomChannels = channels.filter(item => ['voice', 'stage'].includes(item.type) && item.community_id === activeCommunityId && item.id !== joinedVoiceChannelId)
    if (!roomChannels.length) {
      setVoiceMembersByChannel(current => {
        const next = {}
        if (joinedVoiceChannelId && current[joinedVoiceChannelId]) next[joinedVoiceChannelId] = current[joinedVoiceChannelId]
        return next
      })
      return undefined
    }

    let cancelled = false
    const subscriptions = roomChannels.map(room => {
      const observer = supabase.channel(`nexora-voice:${room.id}`, {
        config: {
          private: true,
          presence: { key: `observer:${session.user.id}:${room.id}` },
          broadcast: { self: false }
        }
      })

      observer.on('broadcast', { event: 'voice-status' }, ({ payload }) => {
        if (!cancelled) applyVoiceMemberStatus(payload, room.id)
      })
      observer.on('broadcast', { event: 'voice-member' }, ({ payload }) => {
        if (!cancelled) applyVoiceMembershipEvent(payload, room.id)
      })
      observer.on('presence', { event: 'sync' }, () => {
        if (cancelled) return
        const state = observer.presenceState()
        const members = Object.entries(state).flatMap(([presenceKey, entries]) =>
          (entries || []).slice(-1).map(entry => ({
            user_id: entry.user_id || presenceKey,
            display_name: entry.display_name || 'Nexora member',
            avatar_url: entry.avatar_url || null,
            joined_at: entry.joined_at || null,
            ...((voiceStatusOverridesRef.current.get(`${room.id}:${entry.user_id || presenceKey}`)) || {
              mic_muted: Boolean(entry.mic_muted),
              deafened: Boolean(entry.deafened),
              is_speaking: Boolean(entry.is_speaking)
            })
          }))
        )
        let uniqueMembers = Array.from(new Map(members.map(member => [member.user_id, member])).values())
        uniqueMembers = applyPendingVoiceMembershipOverrides(room.id, uniqueMembers)
        setVoiceMembersByChannel(current => ({ ...current, [room.id]: uniqueMembers }))
      })

      observer.subscribe(status => {
        if (cancelled) return
        if (status === 'SUBSCRIBED') {
          // Presence sync will populate the current occupants; do not track the observer.
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setVoiceMembersByChannel(current => ({ ...current, [room.id]: [] }))
        }
      })
      return { id: room.id, channel: observer }
    })

    return () => {
      cancelled = true
      subscriptions.forEach(({ channel }) => supabase.removeChannel(channel))
    }
  }, [activeCommunityId, channels, joinedVoiceChannelId, session?.user?.id])

  useEffect(() => {
    setVoiceSoundboardEnabled(true)
    setVoiceSoundboardOpen(false)
  }, [joinedVoiceChannelId])

  const joinedVoiceChannelType = channels.find(item => item.id === joinedVoiceChannelId)?.type

  // Live voice-room presence and WebRTC audio transport.
  useEffect(() => {
    if (!session?.user?.id || !joinedVoiceChannelId) {
      setVoiceMembers([])
      setVoicePresenceStatus('disconnected')
      return undefined
    }

    if (!['voice', 'stage'].includes(joinedVoiceChannelType)) {
      setJoinedVoiceChannelId(null)
      return undefined
    }

    let cancelled = false
    const voiceChannel = supabase.channel(`nexora-voice:${joinedVoiceChannelId}`, {
      config: {
        private: true,
        presence: { key: session.user.id },
        broadcast: { self: false }
      }
    })

    voicePresenceChannelRef.current = voiceChannel
    const voiceTiming = voiceJoinTimingRef.current?.channelId === joinedVoiceChannelId ? voiceJoinTimingRef.current : null
    if (voiceTiming) console.info('[Nexora Voice Timing] Realtime subscription started', { channelId: joinedVoiceChannelId, elapsedMs: Math.round(performance.now() - voiceTiming.startedAt) })
    setVoicePresenceStatus('connecting')
    setVoiceMembers([])

    voiceChannel
      .on('broadcast', { event: 'voice-status' }, ({ payload }) => {
        if (!cancelled) applyVoiceMemberStatus(payload, joinedVoiceChannelId)
      })
      .on('broadcast', { event: 'voice-member' }, ({ payload }) => {
        if (!cancelled) applyVoiceMembershipEvent(payload, joinedVoiceChannelId)
      })
      .on('broadcast', { event: 'soundboard-play' }, ({ payload }) => {
        if (cancelled || !payload || payload.user_id === session.user.id) return
        if (!voiceSoundboardEnabledRef.current) return
        if (!VOICE_SOUNDBOARD_SOUNDS.some(sound => sound.id === payload.sound_id)) return
        const now = Date.now()
        const previousPlay = voiceSoundboardRemoteCooldownRef.current.get(payload.user_id) || 0
        if (now - previousPlay < 900) return
        voiceSoundboardRemoteCooldownRef.current.set(payload.user_id, now)
        playVoiceSoundboardEffect(payload.sound_id, voiceSoundboardVolumeRef.current / 100)
      })
      .on('broadcast', { event: 'soundboard-control' }, ({ payload }) => {
        if (!cancelled && typeof payload?.enabled === 'boolean') setVoiceSoundboardEnabled(payload.enabled)
      })
      .on('presence', { event: 'sync' }, () => {
        if (cancelled) return
        const state = voiceChannel.presenceState()
        const members = Object.entries(state).flatMap(([presenceKey, entries]) =>
          (entries || []).slice(-1).map(entry => ({
            user_id: entry.user_id || presenceKey,
            display_name: entry.display_name || 'Nexora member',
            avatar_url: entry.avatar_url || null,
            joined_at: entry.joined_at || null,
            ...((voiceStatusOverridesRef.current.get(`${joinedVoiceChannelId}:${entry.user_id || presenceKey}`)) || {
              mic_muted: Boolean(entry.mic_muted),
              deafened: Boolean(entry.deafened),
              is_speaking: Boolean(entry.is_speaking)
            })
          }))
        )
        let uniqueMembers = Array.from(new Map(members.map(member => [member.user_id, member])).values())
        uniqueMembers = applyPendingVoiceMembershipOverrides(joinedVoiceChannelId, uniqueMembers)
        // Keep the last known member visible briefly if Supabase emits an
        // incomplete Presence snapshot during a metadata update.
        setVoiceMembers(previous => applyPendingVoiceMembershipOverrides(
          joinedVoiceChannelId,
          [...uniqueMembers, ...previous.filter(member => !uniqueMembers.some(incoming => incoming.user_id === member.user_id))]
        ))
        setVoiceMembersByChannel(current => {
          const previous = current[joinedVoiceChannelId] || []
          const merged = [...uniqueMembers, ...previous.filter(member => !uniqueMembers.some(incoming => incoming.user_id === member.user_id))]
          return { ...current, [joinedVoiceChannelId]: applyPendingVoiceMembershipOverrides(joinedVoiceChannelId, merged) }
        })

        // Presence sync can briefly omit a member while metadata is being re-tracked.
        // Do not tear down a working WebRTC peer on a single incomplete snapshot.
        const currentIds = new Set(uniqueMembers.map(member => member.user_id))
        voicePeerRemovalTimersRef.current.forEach((timer, peerId) => {
          if (currentIds.has(peerId)) {
            clearTimeout(timer)
            voicePeerRemovalTimersRef.current.delete(peerId)
          }
        })
        voicePeerConnectionsRef.current.forEach((_connection, peerId) => {
          if (!currentIds.has(peerId) && !voicePeerRemovalTimersRef.current.has(peerId)) {
            const timer = setTimeout(() => {
              voicePeerRemovalTimersRef.current.delete(peerId)
              const latest = voicePresenceChannelRef.current?.presenceState?.() || {}
              const stillPresent = Object.entries(latest).some(([key, entries]) =>
                (entries || []).some(entry => (entry.user_id || key) === peerId)
              )
              if (!stillPresent) {
                closeVoicePeer(peerId)
                setVoiceMembers(previous => previous.filter(member => member.user_id !== peerId))
                setVoiceMembersByChannel(current => ({
                  ...current,
                  [joinedVoiceChannelId]: (current[joinedVoiceChannelId] || []).filter(member => member.user_id !== peerId)
                }))
              }
            }, 4000)
            voicePeerRemovalTimersRef.current.set(peerId, timer)
          }
        })
        uniqueMembers.forEach(member => {
          if (member.user_id !== session.user.id) {
            logVoiceTiming('Peer detected in Presence', member.user_id)
            startVoiceOffer(member.user_id)
          }
        })
      })
      .on('broadcast', { event: 'webrtc-signal' }, ({ payload }) => {
        if (!cancelled) handleVoiceSignal(payload)
      })
      .subscribe(async (status, err) => {
        console.info('[Nexora Voice] Realtime subscription status', {
          channelId: joinedVoiceChannelId,
          status,
          error: err?.message || err?.reason || null,
          errorCode: err?.code || null
        })
        if (cancelled) return
        if (status === 'SUBSCRIBED') {
          if (voiceTiming) console.info('[Nexora Voice Timing] Realtime subscribed', { channelId: joinedVoiceChannelId, elapsedMs: Math.round(performance.now() - voiceTiming.startedAt) })
          setVoicePresenceStatus('connected')
          const trackStartedAt = performance.now()
          const { error } = await voiceChannel.track({
            user_id: session.user.id,
            display_name: profile?.display_name || session.user.email?.split('@')[0] || 'Nexora member',
            avatar_url: profile?.avatar_url || null,
            joined_at: voiceJoinedAtRef.current || (voiceJoinedAtRef.current = new Date().toISOString()),
            mic_muted: voiceMicMuted,
            deafened: voiceDeafened,
            is_speaking: false
          })
          if (voiceTiming && !error) console.info('[Nexora Voice Timing] Presence tracked', { channelId: joinedVoiceChannelId, trackElapsedMs: Math.round(performance.now() - trackStartedAt), totalElapsedMs: Math.round(performance.now() - voiceTiming.startedAt) })
          if (error && !cancelled) {
            setVoicePresenceStatus('error')
            setNotice(`Voice room presence failed: ${error.message}`)
          } else if (!error && !cancelled) {
            const member = {
              user_id: session.user.id,
              display_name: profile?.display_name || session.user.email?.split('@')[0] || 'Nexora member',
              avatar_url: profile?.avatar_url || null,
              joined_at: voiceJoinedAtRef.current,
              mic_muted: voiceMicMutedRef.current,
              deafened: voiceDeafenedRef.current,
              is_speaking: false
            }
            applyVoiceMembershipEvent({ action: 'joined', member }, joinedVoiceChannelId)
            voiceChannel.send({ type: 'broadcast', event: 'voice-member', payload: { action: 'joined', member } }).catch(() => {})
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setVoicePresenceStatus('error')
          const detail = err?.message || err?.reason || err?.code || 'No error details were provided by Realtime.'
          console.error('[Nexora Voice] Realtime connection failed', { channelId: joinedVoiceChannelId, status, error: err || null })
          setNotice(`Could not connect to this voice room (${status}): ${detail}`)
        } else if (status === 'CLOSED') {
          setVoicePresenceStatus('disconnected')
        }
      })

    return () => {
      cancelled = true
      const leavingUserId = session?.user?.id
      if (leavingUserId) {
        voiceChannel.send({ type: 'broadcast', event: 'voice-member', payload: { action: 'left', user_id: leavingUserId } }).catch(() => {})
      }
      voiceChannel.untrack().catch(() => {})
      if (voicePresenceChannelRef.current === voiceChannel) voicePresenceChannelRef.current = null
      voicePeerRemovalTimersRef.current.forEach(clearTimeout)
      voicePeerRemovalTimersRef.current.clear()
      closeAllVoicePeers()
      supabase.removeChannel(voiceChannel)
    }
  }, [joinedVoiceChannelId, joinedVoiceChannelType, session?.user?.id, session?.user?.email, profile?.display_name, profile?.avatar_url])

  // Publish small status packets immediately; Presence is reserved for room membership.
  // This avoids re-tracking the whole Presence payload on every mute/speaking change.
  useEffect(() => {
    const channel = voicePresenceChannelRef.current
    const userId = session?.user?.id
    if (!joinedVoiceChannelId || voicePresenceStatus !== 'connected' || !channel || !userId) return
    channel.send({
      type: 'broadcast',
      event: 'voice-status',
      payload: {
        user_id: userId,
        mic_muted: voiceMicMuted,
        deafened: voiceDeafened,
        is_speaking: voiceIsSpeaking && !voiceMicMuted && !voiceDeafened
      }
    }).catch(() => {})
  }, [voiceMicMuted, voiceDeafened, voiceIsSpeaking, joinedVoiceChannelId, voicePresenceStatus, session?.user?.id])

  function playVoiceMembershipSound(direction) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    let context
    try {
      context = new AudioContextClass()
      const start = context.currentTime
      const frequencies = direction === 'join'
        ? [587.33, 739.99, 880]
        : [880, 739.99, 587.33]
      frequencies.forEach((frequency, index) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const noteStart = start + index * 0.085
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, noteStart)
        gain.gain.setValueAtTime(0.0001, noteStart)
        gain.gain.linearRampToValueAtTime(0.035, noteStart + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.12)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(noteStart)
        oscillator.stop(noteStart + 0.13)
      })
      context.resume().catch(() => {})
      window.setTimeout(() => context.close().catch(() => {}), 500)
    } catch {
      context?.close().catch(() => {})
    }
  }

  async function joinVoiceRoom(channel = activeVoiceChannel) {
    if (!channel || !['voice', 'stage'].includes(channel.type) || !session?.user?.id) return
    if (joinedVoiceChannelId === channel.id || voiceJoinInProgressRef.current) return

    playVoiceMembershipSound('join')

    // Prevent rapid room clicks from starting overlapping microphone requests.
    voiceJoinInProgressRef.current = true
    const joinAttempt = ++voiceJoinAttemptRef.current
    const stageStartsMuted = channel.type === 'stage'
    voiceMicMutedRef.current = stageStartsMuted
    voiceDeafenedRef.current = false
    setVoiceMicMuted(stageStartsMuted)
    setVoiceDeafened(false)
    voiceJoinedAtRef.current = new Date().toISOString()

    // Record local timings so we can identify whether microphone capture or Realtime is slow.
    const joinStartedAt = performance.now()
    voiceJoinTimingRef.current = { channelId: channel.id, startedAt: joinStartedAt, firstRemoteAudioLogged: false }
    console.info('[Nexora Voice Timing] Join clicked', { channelId: channel.id })

    // Start capture directly in the click action, but do not make room entry wait for it.
    const capturePromise = createConfiguredVoiceInput()
    capturePromise.then(() => {
      if (voiceJoinAttemptRef.current === joinAttempt) console.info('[Nexora Voice Timing] Microphone ready', { channelId: channel.id, elapsedMs: Math.round(performance.now() - joinStartedAt) })
    }, error => {
      if (voiceJoinAttemptRef.current === joinAttempt) console.info('[Nexora Voice Timing] Microphone failed', { channelId: channel.id, elapsedMs: Math.round(performance.now() - joinStartedAt), error: error?.message || 'Unknown error' })
    })
    setJoinedVoiceChannelId(channel.id)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not available in this environment.')
      }
      const capture = await capturePromise

      // The user may have disconnected while the browser permission prompt was open.
      // Dispose of this late stream instead of silently reconnecting them.
      if (joinAttempt !== voiceJoinAttemptRef.current) {
        capture.stream?.getTracks().forEach(track => track.stop())
        capture.rawStream?.getTracks().forEach(track => track.stop())
        capture.context?.close().catch(() => {})
        return
      }

      voiceRawStreamRef.current?.getTracks().forEach(track => track.stop())
      voiceInputAudioContextRef.current?.close().catch(() => {})
      voiceRawStreamRef.current = capture.rawStream
      voiceInputAudioContextRef.current = capture.context
      voiceInputGainRef.current = capture.gain
      capture.stream?.getAudioTracks().forEach(track => { track.enabled = !stageStartsMuted })
      setVoiceLocalStream(current => {
        current?.getTracks().forEach(track => track.stop())
        return capture.stream
      })
      setNotice('Microphone ready. Connecting your voice room audio…')
      refreshAudioDevices()
    } catch (error) {
      if (joinAttempt !== voiceJoinAttemptRef.current) return
      setVoiceLocalStream(null)
      setNotice(`Joined the room, but microphone access was unavailable: ${error.message || 'Permission denied'}`)
    } finally {
      if (joinAttempt === voiceJoinAttemptRef.current) {
        voiceJoinInProgressRef.current = false
      }
    }

  }

  function openVoiceChannel(channel) {
    if (!channel || !['voice', 'stage'].includes(channel.type)) return
    setActiveVoiceChannelId(channel.id)
    setMainView('voice-room')
    if (joinedVoiceChannelId !== channel.id) joinVoiceRoom(channel)
  }

  function leaveVoiceRoom() {
    playVoiceMembershipSound('leave')

    // Invalidate any microphone permission request that is still in flight.
    voiceJoinAttemptRef.current += 1
    voiceJoinInProgressRef.current = false
    stopMicrophoneTest()
    voiceLocalStream?.getTracks().forEach(track => track.stop())
    voiceRawStreamRef.current?.getTracks().forEach(track => track.stop())
    voiceRawStreamRef.current = null
    voiceInputAudioContextRef.current?.close().catch(() => {})
    voiceInputAudioContextRef.current = null
    voiceInputGainRef.current = null
    voicePeerRemovalTimersRef.current.forEach(clearTimeout)
    voicePeerRemovalTimersRef.current.clear()
    voiceJoinedAtRef.current = null
    closeAllVoicePeers()
    setVoiceLocalStream(null)
    setJoinedVoiceChannelId(null)
    setVoiceMembers([])
    setVoicePresenceStatus('disconnected')
    voiceMicMutedRef.current = false
    voiceDeafenedRef.current = false
    setVoiceMicMuted(false)
    setVoiceDeafened(false)
    setVoiceIsSpeaking(false)
  }

  function toggleVoiceMic() {
    if (activeVoiceChannel?.type === 'stage' && stageParticipants.find(item => item.user_id === session?.user?.id)?.role !== 'speaker') {
      setNotice('You are in the audience. Raise your hand and wait for a moderator to invite you to speak.')
      return
    }
    // Refs provide an immediate source of truth for rapid consecutive clicks.
    if (voiceDeafenedRef.current) return
    const nextMuted = !voiceMicMutedRef.current
    voiceMicMutedRef.current = nextMuted
    setVoiceMicMuted(nextMuted)
    voiceLocalStream?.getAudioTracks().forEach(track => {
      track.enabled = !nextMuted
    })
    // Update this client's own participant row immediately; broadcasts do not echo to the sender.
    applyVoiceMemberStatus({
      user_id: session?.user?.id,
      mic_muted: nextMuted,
      deafened: voiceDeafenedRef.current,
      is_speaking: false
    }, joinedVoiceChannelId)
  }

  function toggleVoiceDeafen() {
    // Do not derive the next value from a possibly stale render closure.
    const nextDeafened = !voiceDeafenedRef.current
    voiceDeafenedRef.current = nextDeafened
    setVoiceDeafened(nextDeafened)

    // Deafen also mutes the microphone. Undeafening leaves it muted,
    // matching the usual voice-chat behavior until the user unmutes manually.
    if (nextDeafened) {
      voiceMicMutedRef.current = true
      setVoiceMicMuted(true)
    }

    const microphoneEnabled = !voiceMicMutedRef.current && !nextDeafened
    voiceLocalStream?.getAudioTracks().forEach(track => {
      track.enabled = microphoneEnabled
    })
    // Update this client's own participant row immediately; broadcasts do not echo to the sender.
    applyVoiceMemberStatus({
      user_id: session?.user?.id,
      mic_muted: voiceMicMutedRef.current,
      deafened: nextDeafened,
      is_speaking: false
    }, joinedVoiceChannelId)
  }

  function playVoiceSoundboardEffect(soundId, volume = 0.7) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    const patterns = {
      ping: [{ frequency: 880, endFrequency: 1320, delay: 0, duration: 0.2, wave: 'sine' }],
      pop: [{ frequency: 420, endFrequency: 145, delay: 0, duration: 0.14, wave: 'triangle' }],
      chime: [
        { frequency: 660, delay: 0, duration: 0.28, wave: 'sine' },
        { frequency: 990, delay: 0.09, duration: 0.3, wave: 'sine' }
      ],
      drum: [{ frequency: 125, endFrequency: 48, delay: 0, duration: 0.23, wave: 'sine' }],
      sparkle: [
        { frequency: 880, delay: 0, duration: 0.16, wave: 'sine' },
        { frequency: 1175, delay: 0.07, duration: 0.18, wave: 'sine' },
        { frequency: 1480, delay: 0.14, duration: 0.22, wave: 'sine' }
      ]
    }
    const notes = patterns[soundId]
    if (!AudioContextClass || !notes) return
    const context = new AudioContextClass()
    const level = Math.max(0, Math.min(1, Number(volume) || 0))
    if (!level) {
      context.close().catch(() => {})
      return
    }
    let remaining = notes.length
    notes.forEach(note => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const startAt = context.currentTime + note.delay
      const endAt = startAt + note.duration
      oscillator.type = note.wave
      oscillator.frequency.setValueAtTime(note.frequency, startAt)
      if (note.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, endAt)
      gain.gain.setValueAtTime(0.0001, startAt)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, level * 0.18), startAt + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, endAt)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.onended = () => {
        remaining -= 1
        if (!remaining) context.close().catch(() => {})
      }
      oscillator.start(startAt)
      oscillator.stop(endAt + 0.025)
    })
    context.resume().catch(() => {})
  }

  async function playVoiceSoundboard(soundId) {
    if (!VOICE_SOUNDBOARD_SOUNDS.some(sound => sound.id === soundId)) return
    if (!joinedVoiceChannelId || voicePresenceStatus !== 'connected' || !voicePresenceChannelRef.current) {
      setNotice('Join a voice room before using the soundboard.')
      return
    }
    if (!voiceSoundboardEnabled) {
      setNotice('The soundboard is paused by a moderator.')
      return
    }
    const now = Date.now()
    if (now - voiceSoundboardLastPlayedRef.current < 2500) {
      setNotice('Please wait a moment before playing another sound.')
      return
    }
    voiceSoundboardLastPlayedRef.current = now
    playVoiceSoundboardEffect(soundId, voiceSoundboardVolumeRef.current / 100)
    try {
      const status = await voicePresenceChannelRef.current.send({
        type: 'broadcast',
        event: 'soundboard-play',
        payload: { sound_id: soundId, user_id: session.user.id }
      })
      if (status !== 'ok') setNotice('Could not share that sound with the voice room.')
    } catch (error) {
      setNotice(`Could not share sound: ${error.message || 'Unknown error'}`)
    }
  }

  async function toggleVoiceSoundboardEnabled() {
    const canManage = isCommunityOwnerOrGlobalOwner || ['owner', 'admin', 'moderator'].includes(userRole) || myHighestCommunityRole?.permissions?.manage_channels === true
    if (!canManage || !voicePresenceChannelRef.current) return
    const enabled = !voiceSoundboardEnabled
    setVoiceSoundboardEnabled(enabled)
    try {
      const status = await voicePresenceChannelRef.current.send({
        type: 'broadcast',
        event: 'soundboard-control',
        payload: { enabled, changed_by: session.user.id }
      })
      if (status !== 'ok') setNotice('Could not update the room soundboard setting.')
    } catch (error) {
      setNotice(`Could not update soundboard: ${error.message || 'Unknown error'}`)
    }
  }

  const visibleMessages = useMemo(() => messages.filter(m =>
    !search || (m.content || '').toLowerCase().includes(search.toLowerCase()) ||
    (m.profiles?.display_name || '').toLowerCase().includes(search.toLowerCase())
  ), [messages, search])
  const activeChannelName = channels.find(c => c.id === activeChannel)?.name || 'general'
  const activeVoiceChannel = channels.find(channel => channel.id === activeVoiceChannelId && ['voice', 'stage'].includes(channel.type)) || null
  const textChannels = channels.filter(channel => !['voice', 'stage'].includes(channel.type))
  const voiceChannels = channels.filter(channel => ['voice', 'stage'].includes(channel.type))
  const isActiveStageChannel = activeVoiceChannel?.type === 'stage'
  const myStageParticipant = stageParticipants.find(item => item.user_id === session?.user?.id) || null
  const activeCommunity = communities.find(c => c.id === activeCommunityId)
  const isCommunityOwnerOrGlobalOwner = Boolean(activeCommunity && (activeCommunity.owner_id === session?.user?.id || userRole === 'owner'))
  const premiumMembershipActive = premiumMembership?.status === 'active' && (!premiumMembership.expires_at || new Date(premiumMembership.expires_at).getTime() > Date.now())
  const isNexoraPlus = premiumMembershipActive
  const isNexoraPlusMax = premiumMembershipActive && premiumMembership.plan === 'plus_max'
  const activeCommunityElevateBoosts = elevateBoosts.filter(boost => boost.community_id === activeCommunityId)
  const myElevateBoosts = elevateBoosts.filter(boost => boost.user_id === session?.user?.id)
  const elevateBoostCount = activeCommunityElevateBoosts.length
  const elevateLevel = elevateBoostCount >= 14 ? 3 : elevateBoostCount >= 7 ? 2 : elevateBoostCount >= 2 ? 1 : 0
  const elevateNextLevelTarget = elevateLevel === 0 ? 2 : elevateLevel === 1 ? 7 : elevateLevel === 2 ? 14 : 14
  const elevateProgress = elevateLevel === 3 ? 100 : Math.min(100, (elevateBoostCount / elevateNextLevelTarget) * 100)
  const myCommunityRoleIds = communityRoleAssignments[session?.user?.id] || []
  const myHighestCommunityRole = communityRoles
    .filter(role => myCommunityRoleIds.includes(role.id))
    .sort((a, b) => (Number(b.position) || 0) - (Number(a.position) || 0))[0] || null
  const canManageCommunityRoles = Boolean(isCommunityOwnerOrGlobalOwner || (myHighestCommunityRole?.permissions?.manage_roles === true))
  const canManageChannels = Boolean(isCommunityOwnerOrGlobalOwner || userRole === 'admin' || myHighestCommunityRole?.permissions?.manage_channels === true)
  const canManageCommunityAssets = Boolean(isCommunityOwnerOrGlobalOwner || userRole === 'admin' || myHighestCommunityRole?.permissions?.manage_server === true)

  const canModerateStage = Boolean(isCommunityOwnerOrGlobalOwner || ['owner', 'admin', 'moderator'].includes(userRole) || myHighestCommunityRole?.permissions?.manage_channels === true)

  useEffect(() => {
    const channelId = isActiveStageChannel ? activeVoiceChannel?.id : null
    if (!channelId || joinedVoiceChannelId !== channelId || !session?.user?.id) {
      setStageParticipants([])
      return
    }
    let cancelled = false
    let realtimeChannel = null
    async function connectStageRoster() {
      const { error: joinError } = await supabase.rpc('nexora_stage_join', { _channel_id: channelId })
      if (cancelled) return
      if (joinError) { setNotice(`Could not join the stage: ${joinError.message}`); return }
      const { data, error } = await supabase.from('stage_participants').select('channel_id, user_id, role, hand_raised, updated_at').eq('channel_id', channelId)
      if (cancelled) return
      if (error) { setNotice(`Could not load stage participants: ${error.message}`); return }
      setStageParticipants(data || [])
      realtimeChannel = supabase.channel(`stage-roster:${channelId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'stage_participants', filter: `channel_id=eq.${channelId}` }, payload => {
          setStageParticipants(current => {
            if (payload.eventType === 'DELETE') return current.filter(item => item.user_id !== payload.old.user_id)
            const next = payload.new
            return [...current.filter(item => item.user_id !== next.user_id), next]
          })
        }).subscribe()
    }
    connectStageRoster()
    return () => {
      cancelled = true
      if (realtimeChannel) supabase.removeChannel(realtimeChannel)
      supabase.rpc('nexora_stage_leave', { _channel_id: channelId })
    }
  }, [isActiveStageChannel, activeVoiceChannel?.id, joinedVoiceChannelId, session?.user?.id])

  useEffect(() => {
    if (!isActiveStageChannel || joinedVoiceChannelId !== activeVoiceChannel?.id) return
    const participant = stageParticipants.find(item => item.user_id === session?.user?.id)
    if (!participant || participant.role !== 'speaker') {
      voiceMicMutedRef.current = true
      setVoiceMicMuted(true)
      voiceLocalStream?.getAudioTracks().forEach(track => { track.enabled = false })
      applyVoiceMemberStatus({ user_id: session?.user?.id, mic_muted: true, deafened: voiceDeafenedRef.current, is_speaking: false }, joinedVoiceChannelId)
    }
  }, [isActiveStageChannel, activeVoiceChannel?.id, joinedVoiceChannelId, stageParticipants, session?.user?.id, voiceLocalStream])

  async function toggleStageHand() {
    if (!activeVoiceChannel?.id || !myStageParticipant || stageActionBusy) return
    setStageActionBusy(true)
    const { error } = await supabase.rpc('nexora_stage_raise_hand', { _channel_id: activeVoiceChannel.id, _raised: !myStageParticipant.hand_raised })
    setStageActionBusy(false)
    if (error) setNotice(`Could not update your hand: ${error.message}`)
  }

  async function setStageSpeaker(userId, role) {
    if (!activeVoiceChannel?.id || !canModerateStage || !userId || stageActionBusy) return
    setStageActionBusy(true)
    const { error } = await supabase.rpc('nexora_stage_set_role', { _channel_id: activeVoiceChannel.id, _target_user_id: userId, _role: role })
    setStageActionBusy(false)
    if (error) setNotice(`Could not update stage role: ${error.message}`)
  }

  const canViewAuditLog = Boolean(isCommunityOwnerOrGlobalOwner || communityRoles.some(role => myCommunityRoleIds.includes(role.id) && role.permissions?.view_audit_log === true))
  const canManageAutomod = Boolean(isCommunityOwnerOrGlobalOwner || userRole === 'admin')

  function openMemberProfilePreview(memberOrId, event, serverContext = false) {
    const source = typeof memberOrId === 'string' ? allMembers.find(item => item.id === memberOrId) : memberOrId;
    const userId = source?.id || source?.user_id;
    if (!userId) return;
    const knownProfile = allMembers.find(item => item.id === userId) || (profile?.id === userId ? profile : {});
    const targetProfile = { ...knownProfile, ...(source || {}), id: userId };
    if (mainView === 'dm' && activeDm) {
      if (event?.currentTarget?.getBoundingClientRect) {
        const rect = event.currentTarget.getBoundingClientRect();
        const margin = 12;
        const width = Math.min(340, Math.max(0, window.innerWidth - margin * 2));
        const fitsRight = rect.right + width + margin <= window.innerWidth - 336;
        const left = Math.max(margin, Math.min(fitsRight ? rect.right + margin : rect.left - width - margin, window.innerWidth - width - margin));
        const top = Math.max(margin, Math.min(rect.top, window.innerHeight - 440));
        setDmPopupAnchor({ top, left });
      } else setDmPopupAnchor({ top: 90, left: 24 });
      setSelectedProfileServerContext(Boolean(serverContext));
      setDmPopupProfile(targetProfile);
      return;
    }
    if (event?.currentTarget?.getBoundingClientRect) {
      const rect = event.currentTarget.getBoundingClientRect();
      const margin = 12;
      const popoutWidth = Math.min(360, Math.max(0, window.innerWidth - margin * 2));
      const popoutHeight = Math.max(0, window.innerHeight - margin * 2);
      const fitsRight = rect.right + popoutWidth + margin <= window.innerWidth;
      const fitsLeft = rect.left - popoutWidth - margin >= margin;
      const preferredLeft = fitsRight ? rect.right + margin : fitsLeft ? rect.left - popoutWidth - margin : margin;
      const left = Math.max(margin, Math.min(preferredLeft, window.innerWidth - popoutWidth - margin));
      const top = Math.max(margin, Math.min(rect.top, window.innerHeight - popoutHeight - margin));
      setSelectedProfileAnchor({ top, left });
    } else setSelectedProfileAnchor(null);
    setSelectedProfileServerContext(Boolean(serverContext));
    setIsDmDockedProfile(false);
    setSelectedProfile(targetProfile);
  }

  useEffect(() => {
    // The docked recipient profile belongs only to an active DM view.
    // Clear it when navigating to a server/other view or when the DM is closed.
    if (mainView !== 'dm' || !activeDm || !session?.user?.id) {
      if (isDmDockedProfile) {
        setIsDmDockedProfile(false);
        setSelectedProfile(null);
        setSelectedProfileAnchor(null);
      }
      return;
    }
    if (selectedProfileAnchor) return;
    const otherUserId = activeDm.user_one === session.user.id ? activeDm.user_two : activeDm.user_one;
    if (!otherUserId) return;
    const knownProfile = allMembers.find(member => member.id === otherUserId)
      || (profile?.id === otherUserId ? profile : {});
    setIsDmDockedProfile(true);
    setSelectedProfile({ ...knownProfile, id: otherUserId });
    setSelectedProfileAnchor(null);
  }, [mainView, activeDm?.id, activeDm?.user_one, activeDm?.user_two, allMembers, profile, session?.user?.id, selectedProfileAnchor, isDmDockedProfile]);

  function closeSelectedProfilePreview() {
    setSelectedProfileAnchor(null);
    if (mainView === 'dm' && activeDm && session?.user?.id) {
      const otherUserId = activeDm.user_one === session.user.id ? activeDm.user_two : activeDm.user_one;
      if (otherUserId) {
        const knownProfile = allMembers.find(member => member.id === otherUserId)
          || (profile?.id === otherUserId ? profile : {});
        setIsDmDockedProfile(true);
        setSelectedProfile({ ...knownProfile, id: otherUserId });
        return;
      }
    }
    setIsDmDockedProfile(false);
    setSelectedProfile(null);
  }

  async function saveSelectedProfileNote() {
    const peerId = selectedProfile?.id
    const userId = session?.user?.id
    if (!peerId || !userId || peerId === userId || selectedProfileNoteSaving) return
    const note = selectedProfileNoteDraft.trim().slice(0, 1000)
    setSelectedProfileNoteSaving(true)
    const result = note
      ? await supabase.from('nexora_profile_notes').upsert({
          user_id: userId,
          peer_user_id: peerId,
          note,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,peer_user_id' })
      : await supabase.from('nexora_profile_notes').delete()
          .eq('user_id', userId)
          .eq('peer_user_id', peerId)
    if (result.error) {
      setNotice(`Could not save private note: ${result.error.message}`)
    } else {
      setSelectedProfileNote(note)
      setSelectedProfileNoteDraft(note)
      setSelectedProfileNoteEditing(false)
    }
    setSelectedProfileNoteSaving(false)
  }

  function openMemberContextMenu(memberOrId, event, serverContext = false) {
    event?.preventDefault()
    const source = typeof memberOrId === 'string' ? allMembers.find(item => item.id === memberOrId) : memberOrId
    const userId = source?.id || source?.user_id
    if (!userId) return
    const knownProfile = allMembers.find(item => item.id === userId) || (profile?.id === userId ? profile : {})
    const target = { ...knownProfile, ...(source || {}), id: userId }
    const menuWidth = 236
    const menuHeight = serverContext ? 430 : 360
    const x = Math.max(8, Math.min(event?.clientX || 8, window.innerWidth - menuWidth - 8))
    const y = Math.max(8, Math.min(event?.clientY || 8, window.innerHeight - menuHeight - 8))
    setMemberContextMenu({ member: target, x, y, serverContext })
  }

  useEffect(() => {
    if (!session?.user?.id) { setFriendNicknames({}); return }
    let cancelled = false
    supabase.from('nexora_friend_nicknames').select('friend_id, nickname').eq('user_id', session.user.id)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) { setNotice(`Could not load friend nicknames: ${error.message}`); return }
        setFriendNicknames(Object.fromEntries((data || []).map(row => [row.friend_id, row.nickname])))
      })
    return () => { cancelled = true }
  }, [session?.user?.id])

  function getFriendDisplayName(memberOrId, fallback = 'Nexora member') {
    const member = typeof memberOrId === 'string' ? allMembers.find(item => item.id === memberOrId) : memberOrId
    if (!member) return fallback
    return friendNicknames[member.id] || member.display_name || fallback
  }

  async function saveFriendNickname() {
    if (!friendNicknameDialog?.member?.id || !session?.user?.id) return
    const nickname = friendNicknameDraft.trim().slice(0, 32)
    setFriendNicknameSaving(true)
    const { error } = nickname
      ? await supabase.from('nexora_friend_nicknames').upsert({ user_id: session.user.id, friend_id: friendNicknameDialog.member.id, nickname, updated_at: new Date().toISOString() }, { onConflict: 'user_id,friend_id' })
      : await supabase.from('nexora_friend_nicknames').delete().eq('user_id', session.user.id).eq('friend_id', friendNicknameDialog.member.id)
    setFriendNicknameSaving(false)
    if (error) { setNotice(`Could not save friend nickname: ${error.message}`); return }
    setFriendNicknames(current => {
      const next = { ...current }
      if (nickname) next[friendNicknameDialog.member.id] = nickname
      else delete next[friendNicknameDialog.member.id]
      return next
    })
    setFriendNicknameDialog(null)
    setFriendNicknameDraft('')
    setNotice(nickname ? 'Friend nickname saved. Only you can see it.' : 'Friend nickname removed.')
  }

  function openDmContextMenu(conversation, member, event) {
    event?.preventDefault()
    const menuWidth = 258
    const menuHeight = 570
    const x = Math.max(8, Math.min(event?.clientX || 8, window.innerWidth - menuWidth - 8))
    const y = Math.max(8, Math.min(event?.clientY || 8, window.innerHeight - menuHeight - 8))
    setDmContextSettings({ is_pinned: false, is_muted: false, is_ignored: false, note: '', nickname: '' })
    setDmContextMenu({ conversation, member, x, y })
    supabase.from('nexora_dm_user_settings')
      .select('is_pinned, is_muted, is_ignored, note, nickname')
      .eq('user_id', session.user.id)
      .eq('conversation_id', conversation.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) { setNotice(`Could not load DM settings: ${error.message}`); return }
        if (data) setDmContextSettings(data)
      })
  }

  async function saveDmContextSetting(patch) {
    if (!dmContextMenu || !session?.user?.id) return
    const next = { ...dmContextSettings, ...patch }
    setDmContextSettings(next)
    const { error } = await supabase.from('nexora_dm_user_settings').upsert({
      user_id: session.user.id,
      conversation_id: dmContextMenu.conversation.id,
      peer_user_id: dmContextMenu.member.id,
      ...patch,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,conversation_id' })
    if (error) setNotice(`Could not save DM setting: ${error.message}`)
  }

  async function closeDmConversation(conversation) {
    if (!conversation || !session?.user?.id) return
    const next = new Set(closedDmIds)
    next.add(conversation.id)
    setClosedDmIds(next)
    try { localStorage.setItem(`nexora:closed-dms:${session.user.id}`, JSON.stringify([...next])) } catch {}
    if (activeDm?.id === conversation.id) { setActiveDm(null); setDmMessages([]); setMainView('dm') }
    setDmContextMenu(null)
    setNotice('Direct message closed.')
  }

  async function closeDmFromContextMenu() {
    if (!dmContextMenu) return
    await closeDmConversation(dmContextMenu.conversation)
  }

  function closeNexoraBotDm() {
    if (!session?.user?.id) return
    setBotDmClosed(true)
    try { localStorage.setItem(`nexora:bot-dm-closed:${session.user.id}`, '1') } catch {}
    if (mainView === 'nexora-bot') setMainView('dm')
  }

  function highestRoleForMember(userId) {
    if (!userId) return null
    const assignedIds = communityRoleAssignments[userId] || (selectedProfile?.id === userId ? selectedProfileRoleIds : [])
    return communityRoles
      .filter(role => assignedIds.includes(role.id))
      .sort((a, b) => (Number(b.position) || 0) - (Number(a.position) || 0))[0] || null
  }

  function canManageMemberRoleAssignments(userId) {
    if (!canManageCommunityRoles || !userId) return false
    if (isCommunityOwnerOrGlobalOwner) return true
    if (userId === session?.user?.id || userId === activeCommunity?.owner_id || !myHighestCommunityRole) return false
    const targetHighestRole = highestRoleForMember(userId)
    return !targetHighestRole || (Number(targetHighestRole.position) || 0) < (Number(myHighestCommunityRole.position) || 0)
  }

  function canManageSpecificCommunityRole(role) {
    if (!role || !canManageCommunityRoles) return false
    if (isCommunityOwnerOrGlobalOwner) return true
    return Boolean(myHighestCommunityRole && (Number(role.position) || 0) < (Number(myHighestCommunityRole.position) || 0))
  }

  async function loadCommunityAuditLogs() {
    if (!activeCommunityId || !canViewAuditLog) {
      setAuditLogs([])
      return
    }
    setAuditLogsLoading(true)
    const { data, error } = await supabase
      .from('community_audit_logs')
      .select('id, community_id, actor_id, target_user_id, action, target_type, target_id, details, created_at')
      .eq('community_id', activeCommunityId)
      .order('created_at', { ascending: false })
      .limit(150)
    setAuditLogsLoading(false)
    if (error) {
      setNotice(`Could not load audit log: ${error.message}`)
      return
    }
    setAuditLogs(data || [])
  }

  useEffect(() => {
    if (!session || !activeCommunityId || !canViewAuditLog || mainView !== 'server-settings' || serverSettingsTab !== 'audit-log') {
      return
    }
    let cancelled = false
    const load = async () => {
      setAuditLogsLoading(true)
      const { data, error } = await supabase
        .from('community_audit_logs')
        .select('id, community_id, actor_id, target_user_id, action, target_type, target_id, details, created_at')
        .eq('community_id', activeCommunityId)
        .order('created_at', { ascending: false })
        .limit(150)
      if (cancelled) return
      setAuditLogsLoading(false)
      if (error) setNotice(`Could not load audit log: ${error.message}`)
      else setAuditLogs(data || [])
    }
    load()
    const subscription = supabase.channel(`community-audit-${activeCommunityId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_audit_logs', filter: `community_id=eq.${activeCommunityId}` }, payload => {
        if (!cancelled) setAuditLogs(current => [payload.new, ...current.filter(item => item.id !== payload.new.id)].slice(0, 150))
      })
      .subscribe()
    return () => {
      cancelled = true
      supabase.removeChannel(subscription)
    }
  }, [session?.user?.id, activeCommunityId, canViewAuditLog, mainView, serverSettingsTab])

  function auditActionLabel(log) {
    const action = String(log.action || '')
    const [table, operation] = action.split('.')
    const details = log.details || {}
    const record = details.new || details.old || {}
    let roleName = record.name || ''
    if (!roleName && (table === 'community_member_roles' || table === 'community_roles')) {
      const roleId = record.role_id || log.target_id
      roleName = communityRoles.find(role => role.id === roleId)?.name || ''
    }
    if (action === 'community_member_roles.delete') {
      return roleName ? `Removed the ${roleName} role` : 'Removed a role'
    }
    if (action === 'community_member_roles.insert') {
      return roleName ? `Assigned the ${roleName} role` : 'Assigned a role'
    }
    if (action === 'community_roles.delete') {
      return roleName ? `Deleted the ${roleName} role` : 'Role deleted'
    }
    if (action === 'community_roles.insert') {
      return roleName ? `Created the ${roleName} role` : 'Role created'
    }
    const labels = {
      'communities.insert': 'Community created',
      'communities.update': 'Server settings updated',
      'communities.delete': 'Community deleted',
      'channels.insert': 'Channel created',
      'channels.update': 'Channel updated',
      'channels.delete': 'Channel deleted',
      'community_members.insert': 'Member joined',
      'community_members.delete': 'Member kicked',
      'community_bans.insert': 'Member banned',
      'community_bans.delete': 'Member unbanned',
      'community_roles.update': 'Role updated'
    }
    return labels[action] || `${table || 'Community'} ${operation || 'updated'}`
  }

  // A ban creates both a ban record and a membership deletion.
  // Keep the explicit ban event and suppress its paired deletion so it is not shown as a kick.
  function isBanRemovalEvent(log) {
    if (log.action !== 'community_members.delete' || !log.target_user_id) return false
    const eventTime = new Date(log.created_at).getTime()
    return auditLogs.some(other => {
      if (other.action !== 'community_bans.insert' || other.target_user_id !== log.target_user_id) return false
      const otherTime = new Date(other.created_at).getTime()
      return Number.isFinite(eventTime) && Number.isFinite(otherTime) && Math.abs(eventTime - otherTime) <= 60000
    })
  }

  function shouldShowAuditLog(log) {
    return !isBanRemovalEvent(log)
      && (auditFilter === 'all' || auditCategory(log) === auditFilter)
      && `${auditActionLabel(log)} ${auditTargetLabel(log)} ${log.action || ''}`.toLowerCase().includes(auditSearch.trim().toLowerCase())
  }

  function auditCategory(log) {
    const table = String(log.target_type || log.action || '').split('.')[0]
    if (table === 'community_roles' || table === 'community_member_roles') return 'roles'
    if (table === 'channels') return 'channels'
    if (table === 'communities') return 'server'
    return 'members'
  }

  function auditTargetLabel(log) {
    const details = log.details || {}
    const record = details.new || details.old || {}
    if (details.target_name) return details.target_name
    if (log.target_user_id) {
      const member = allMembers.find(item => item.id === log.target_user_id)
      return member?.display_name || 'Former member'
    }
    if (record.name) return record.name
    if (record.user_id) {
      const member = allMembers.find(item => item.id === record.user_id)
      return member?.display_name || 'Member'
    }
    return log.target_type === 'communities' ? (activeCommunity?.name || 'Server') : log.target_type === 'channels' ? 'Channel' : '—'
  }

  function toggleAuditLogExpanded(logId) {
    setExpandedAuditLogIds(current => {
      const next = new Set(current)
      if (next.has(logId)) next.delete(logId)
      else next.add(logId)
      return next
    })
  }

  function auditFieldLabel(key) {
    const labels = {
      name: 'Name', description: 'Description', icon_url: 'Server icon URL',
      banner_url: 'Server banner URL', color: 'Role color', position: 'Role position',
      permissions: 'Permissions', role_id: 'Role', role_name: 'Role',
      user_id: 'Member', reason: 'Reason', status: 'Status',
      created_at: 'Created at', updated_at: 'Updated at'
    }
    return labels[key] || key.replace(/_/g, ' ').replace(/\\b\\w/g, char => char.toUpperCase())
  }

  function auditValueLabel(key, value) {
    if (value === null || value === undefined || value === '') return '—'
    if (key === 'role_id' || key === 'role_name') {
      return (logRoleName(value) || String(value))
    }
    if (key === 'user_id') {
      const member = allMembers.find(item => item.id === value)
      return member?.display_name || 'Member'
    }
    if (key === 'permissions' && typeof value === 'object') {
      const enabled = Object.entries(value).filter(([, allowed]) => allowed === true).map(([permission]) => auditFieldLabel(permission))
      return enabled.length ? enabled.join(', ') : 'No permissions enabled'
    }
    if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled'
    if (typeof value === 'object') return JSON.stringify(value, null, 2)
    return String(value)
  }

  function logRoleName(roleId) {
    return communityRoles.find(role => role.id === roleId)?.name || ''
  }

  function auditDetailEntries(log) {
    const details = log.details || {}
    const oldRecord = details.old && typeof details.old === 'object' ? details.old : {}
    const newRecord = details.new && typeof details.new === 'object' ? details.new : {}
    const keys = [...new Set([...Object.keys(oldRecord), ...Object.keys(newRecord)])]
      .filter(key => !['id', 'community_id', 'created_by', 'assigned_by', 'banned_by'].includes(key))
    return keys.map(key => ({
      key,
      label: auditFieldLabel(key),
      oldValue: Object.prototype.hasOwnProperty.call(oldRecord, key) ? auditValueLabel(key, oldRecord[key]) : '—',
      newValue: Object.prototype.hasOwnProperty.call(newRecord, key) ? auditValueLabel(key, newRecord[key]) : '—'
    })).filter(entry => entry.oldValue !== entry.newValue)
  }

  useEffect(() => {
    if (!activeCommunityId) { setCommunityRoles([]); setCommunityRoleAssignments({}); return }
    let cancelled = false
    async function loadCommunityRoleDisplayData() {
      const [rolesResult, assignmentsResult] = await Promise.all([
        supabase.from('community_roles').select('id, community_id, name, color, position, permissions, created_at, updated_at').eq('community_id', activeCommunityId).order('position', { ascending: false }),
        supabase.from('community_member_roles').select('user_id, role_id').eq('community_id', activeCommunityId)
      ])
      if (cancelled) return
      if (!rolesResult.error) setCommunityRoles(rolesResult.data || [])
      else setNotice(`Could not load community roles: ${rolesResult.error.message}`)
      if (!assignmentsResult.error) {
        const grouped = {}
        for (const assignment of assignmentsResult.data || []) {
          (grouped[assignment.user_id] ||= []).push(assignment.role_id)
        }
        setCommunityRoleAssignments(grouped)
      } else setNotice(`Could not load role assignments: ${assignmentsResult.error.message}`)
    }
    loadCommunityRoleDisplayData()
    return () => { cancelled = true }
  }, [activeCommunityId])

  useEffect(() => {
    let cancelled = false
    async function loadProfileRoleData() {
      if (!selectedProfile || !activeCommunityId || !communityMemberIds.includes(selectedProfile.id)) {
        setSelectedProfileRoleIds([])
        setProfileRolePickerOpen(false)
        return
      }
      setProfileRolesLoading(true)
      const [roleResult, assignmentResult] = await Promise.all([
        supabase.from('community_roles')
          .select('id, community_id, name, color, position, permissions, created_at, updated_at')
          .eq('community_id', activeCommunityId)
          .order('position', { ascending: false }),
        supabase.from('community_member_roles')
          .select('role_id')
          .eq('community_id', activeCommunityId)
          .eq('user_id', selectedProfile.id)
      ])
      if (cancelled) return
      if (roleResult.error) setNotice(`Could not load member roles: ${roleResult.error.message}`)
      else setCommunityRoles(roleResult.data || [])
      if (assignmentResult.error) setNotice(`Could not load assigned roles: ${assignmentResult.error.message}`)
      else { const ids = (assignmentResult.data || []).map(item => item.role_id); setSelectedProfileRoleIds(ids); setCommunityRoleAssignments(current => ({ ...current, [selectedProfile.id]: ids })) }
      setProfileRolesLoading(false)
    }
    loadProfileRoleData()
    return () => { cancelled = true }
  }, [selectedProfile?.id, activeCommunityId, communityMemberIds.join('|')])

  async function toggleProfileRole(role) {
    if (!activeCommunityId || !selectedProfile || !canManageCommunityRoles || profileRoleSaving) return
    const assign = !selectedProfileRoleIds.includes(role.id)
    setProfileRoleSaving(true)
    const { error } = await supabase.rpc('set_community_member_role', {
      _community_id: activeCommunityId,
      _user_id: selectedProfile.id,
      _role_id: role.id,
      _assign: assign
    })
    setProfileRoleSaving(false)
    if (error) {
      setNotice(`Could not ${assign ? 'add' : 'remove'} role: ${error.message}`)
      return
    }
    setSelectedProfileRoleIds(current => assign ? [...current, role.id] : current.filter(id => id !== role.id))
    setCommunityRoleAssignments(current => ({ ...current, [selectedProfile.id]: assign ? [...(current[selectedProfile.id] || selectedProfileRoleIds), role.id] : (current[selectedProfile.id] || selectedProfileRoleIds).filter(id => id !== role.id) }))
    setNotice(`${role.name} ${assign ? 'added to' : 'removed from'} ${selectedProfile.display_name || 'member'}.`)
  }
  function openOwnProfileEditor() {
    setEditDisplayName(profile?.display_name || '')
    setEditSelectedServerTagCommunityId(profile?.profile_showcase?.selected_server_tag_community_id || '')
    setEditAboutMe(profile?.about_me || '')
    setEditCustomStatus(profile?.custom_status || '')
    setEditCustomStatusEmoji(profile?.profile_showcase?.custom_status_emoji || '')
    setEditFavoriteGames((profile?.profile_showcase?.games || []).join(', '))
    setEditFeaturedGame(profile?.profile_showcase?.featured_game || '')
    setEditFavoriteActivities((profile?.profile_showcase?.activities || []).join(', '))
    setEditShowcaseOrder(profile?.profile_showcase?.section_order || ['about', 'games', 'activities'])
    setEditAvatarDecoration(profile?.avatar_decoration || 'none')
    setEditProfileEffect(profile?.profile_effect || 'none')
    setEditProfileTheme(profile?.profile_theme || 'default')
    setEditProfileBackground(profile?.profile_showcase?.animated_background || 'none')
    setEditProfileAccent(profile?.profile_showcase?.accent_color || '#8b7cff')
    setBannerAdjust({
      x: Number(profile?.banner_position_x ?? 50),
      y: Number(profile?.banner_position_y ?? 50),
      zoom: Number(profile?.banner_zoom ?? 1)
    })
    setUserSettingsTab('account')
    setMainView('voice-settings')
    setSelectedProfile(null)
    setSelectedProfileAnchor(null)
    setProfileEditorOpen(true)
  }

  const bannerPreviewImage = bannerDraftUrl || profile?.banner_url

  function startBannerDrag(event) {
    if (!bannerPreviewImage) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    bannerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: bannerAdjust.x,
      originY: bannerAdjust.y,
      width: event.currentTarget.getBoundingClientRect().width,
      height: event.currentTarget.getBoundingClientRect().height
    }
  }

  function moveBannerDrag(event) {
    const drag = bannerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const zoomFactor = Math.max(1, bannerAdjust.zoom)
    setBannerAdjust(current => ({
      ...current,
      x: Math.max(0, Math.min(100, drag.originX - ((event.clientX - drag.startX) / Math.max(1, drag.width)) * 100 / zoomFactor)),
      y: Math.max(0, Math.min(100, drag.originY - ((event.clientY - drag.startY) / Math.max(1, drag.height)) * 100 / zoomFactor))
    }))
  }

  function stopBannerDrag(event) {
    if (bannerDragRef.current?.pointerId === event.pointerId) bannerDragRef.current = null
  }

  const bannerPreviewStyle = bannerPreviewImage ? {
    backgroundImage: `url("${bannerPreviewImage}")`,
    backgroundPosition: `${bannerAdjust.x}% ${bannerAdjust.y}%`,
    backgroundSize: `${bannerAdjust.zoom * 100}% auto`
  } : undefined

  function moveShowcaseSection(section, direction) {
    setEditShowcaseOrder(current => {
      const order = [...current]
      const index = order.indexOf(section)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return current
      ;[order[index], order[nextIndex]] = [order[nextIndex], order[index]]
      return order
    })
  }

  async function saveProfile(e) {
    e.preventDefault()
    const display_name = editDisplayName.trim()
    if (editProfileBackground !== 'none' && !isNexoraPlusMax) { setNotice('Animated profile backgrounds require Nexora Plus Max.'); return }
    if (!display_name) { setNotice('Display name cannot be empty.'); return }
    setProfileSaving(true)
    try {
      let bannerUrl = profile?.banner_url || ''
      if (bannerDraftFile) {
        const userId = session.user.id
        const extension = bannerDraftFile.name.split('.').pop()?.toLowerCase() || 'jpg'
        const filePath = `${userId}/banner-${Date.now()}.${extension}`
        const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, bannerDraftFile, {
          cacheControl: '3600', upsert: false
        })
        if (uploadError) throw uploadError
        const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
        bannerUrl = data.publicUrl
      }

      const updates = {
        display_name,
        about_me: editAboutMe.trim(),
        custom_status: editCustomStatus.trim(),
        profile_showcase: {
          custom_status_emoji: editCustomStatusEmoji,
          games: editFavoriteGames.split(',').map(value => value.trim()).filter(Boolean).slice(0, 5),
          featured_game: editFeaturedGame,
          activities: editFavoriteActivities.split(',').map(value => value.trim()).filter(Boolean).slice(0, 5),
          section_order: editShowcaseOrder,
          accent_color: platformFeatureFlags.premium_cosmetics === false ? '#8b7cff' : editProfileAccent,
          animated_background: platformFeatureFlags.premium_cosmetics === false ? 'none' : editProfileBackground,
          selected_server_tag_community_id: editSelectedServerTagCommunityId || null
        },
        avatar_decoration: platformFeatureFlags.premium_cosmetics === false ? 'none' : editAvatarDecoration,
        profile_theme: platformFeatureFlags.premium_cosmetics === false ? 'default' : editProfileTheme,
        profile_effect: platformFeatureFlags.premium_cosmetics === false ? 'none' : editProfileEffect,
        banner_url: bannerUrl,
        banner_position_x: bannerAdjust.x,
        banner_position_y: bannerAdjust.y,
        banner_zoom: bannerAdjust.zoom
      }
      const { error } = await supabase.from('profiles').update(updates).eq('id', session.user.id)
      if (error) throw error

      setProfile(previous => ({ ...previous, ...updates }))
      setAllMembers(previous => previous.map(member => member.id === session.user.id ? { ...member, ...updates } : member))
      setSelectedProfile(previous => previous?.id === session.user.id ? { ...previous, ...updates } : previous)
      setBannerDraftFile(null)
      setBannerDraftUrl('')
      setProfileEditorOpen(false)
      setNotice(bannerDraftFile ? 'Banner uploaded and profile saved!' : 'Profile updated!')
    } catch (error) {
      setNotice(`Could not save profile: ${error.message}`)
    } finally {
      setProfileSaving(false)
    }
  }
  const uploadAvatar = async (event) => {
  const file = event.target.files?.[0]
  if (!file || !session?.user?.id) return
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
  if (isGif && !isNexoraPlus) {
    setNotice('Animated profile pictures require Nexora Plus or Nexora Plus Max.')
    event.target.value = ''
    return
  }

  if (!file.type.startsWith('image/')) {
    setNotice('Please select an image.')
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    setNotice('Image must be smaller than 5 MB.')
    return
  }

  setUploadingAvatar(true)

  try {
    const userId = session.user.id
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const filePath = `${userId}/${Date.now()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (uploadError) throw uploadError

    const { data } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath)

    const avatarUrl = data.publicUrl

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrl })
      .eq('id', userId)

    if (updateError) throw updateError

    setProfile(previous => ({
      ...previous,
      avatar_url: avatarUrl
    }))

    setAllMembers(previous =>
      previous.map(member =>
        member.id === userId
          ? { ...member, avatar_url: avatarUrl }
          : member
      )
    )

    setNotice('Profile picture updated!')
  } catch (error) {
    setNotice(`Avatar upload failed: ${error.message}`)
  } finally {
    setUploadingAvatar(false)
    event.target.value = ''
  }
}
  const uploadBanner = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
    if (isGif && !isNexoraPlusMax) {
      setNotice('Animated profile banners require Nexora Plus Max.')
      event.target.value = ''
      return
    }
    if (!file.type.startsWith('image/')) {
      setNotice('Please select an image.')
      event.target.value = ''
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setNotice('Banner image must be smaller than 8 MB.')
      event.target.value = ''
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setBannerDraftFile(file)
    setBannerDraftUrl(previewUrl)
    setBannerAdjust({ x: 50, y: 50, zoom: 1 })
    setEditDisplayName(profile?.display_name || '')
    setEditAboutMe(profile?.about_me || '')
    setEditCustomStatus(profile?.custom_status || '')
    setEditCustomStatusEmoji(profile?.profile_showcase?.custom_status_emoji || '')
    setEditFavoriteGames((profile?.profile_showcase?.games || []).join(', '))
    setEditFeaturedGame(profile?.profile_showcase?.featured_game || '')
    setEditFavoriteActivities((profile?.profile_showcase?.activities || []).join(', '))
    setEditShowcaseOrder(profile?.profile_showcase?.section_order || ['about', 'games', 'activities'])
    setEditAvatarDecoration(profile?.avatar_decoration || 'none')
    setEditProfileEffect(profile?.profile_effect || 'none')
    setEditProfileTheme(profile?.profile_theme || 'default')
    setUserSettingsTab('account')
    setMainView('voice-settings')
    setSelectedProfile(null)
    setSelectedProfileAnchor(null)
    setProfileEditorOpen(true)
    setNotice('Preview your banner, adjust it, then choose Save changes to upload.')
    event.target.value = ''
  }

  useEffect(() => {
    if (mainView === 'admin' && !roleLoading && !['owner', 'admin', 'moderator'].includes(userRole)) {
      setMainView('channels')
      setNotice('You no longer have access to the admin dashboard.')
    }
  }, [mainView, roleLoading, userRole])

  useEffect(() => {
    if (!session || mainView !== 'admin' || !['owner', 'admin', 'moderator'].includes(userRole)) return
    let cancelled = false
    async function loadAdminRoles() {
      const { data, error } = await supabase
        .from('nexora_user_roles')
        .select('user_id, role, created_at')
      if (cancelled) return
      if (error) {
        setAdminRoles([])
        setNotice(`Could not load member roles: ${error.message}`)
      } else {
        setAdminRoles(data || [])
      }
    }
    loadAdminRoles()
    return () => { cancelled = true }
  }, [session, mainView, userRole])

  useEffect(() => {
    if (!session?.user?.id || mainView !== 'admin' || !['owner', 'admin', 'moderator'].includes(userRole)) {
      setStaffPermissions(null)
      return
    }
    let cancelled = false
    setStaffPermissions(null)
    supabase.rpc('nexora_get_my_staff_permissions').then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setStaffPermissions({})
        setNotice(`Could not load your platform staff permissions: ${error.message}`)
      } else setStaffPermissions(data || {})
    }).catch(error => {
      if (!cancelled) {
        setStaffPermissions({})
        setNotice(`Could not load your platform staff permissions: ${error.message || 'Unknown error'}`)
      }
    })
    return () => { cancelled = true }
  }, [session?.user?.id, userRole, mainView, adminTab])

  function canAccessStaffTab(tab) {
    return userRole === 'owner' || staffPermissions?.[tab] === true
  }

  useEffect(() => {
    if (mainView !== 'admin' || !['admin', 'moderator'].includes(userRole) || !staffPermissions) return
    if (adminTab === 'permissions' || (adminTab === 'staff-permissions' && userRole === 'owner') || canAccessStaffTab(adminTab)) return
    const fallback = ['overview', 'communities', 'moderation', 'audit', 'security', 'members', 'support', 'operations', 'control', 'badges', 'bot']
      .find(tab => canAccessStaffTab(tab))
    setAdminTab(fallback || 'permissions')
    setNotice('Your access to that Admin Dashboard section has been changed.')
  }, [mainView, userRole, adminTab, staffPermissions])

  async function refreshMemberProgress() {
    if (!session?.user?.id) return
    const [xpResult, badgeResult] = await Promise.all([supabase.from('nexora_xp_profiles').select('user_id, xp, level'), supabase.from('nexora_user_badges').select('user_id, badge_key, source')])
    if (xpResult.error || badgeResult.error) { const error = xpResult.error || badgeResult.error; if (error.code !== '42P01') setNotice(`Could not load XP and badges: ${error.message}`); return }
    const xp = Object.fromEntries((xpResult.data || []).map(row => [row.user_id, row]))
    const badges = (badgeResult.data || []).reduce((result, row) => { (result[row.user_id] ||= []).push(row); return result }, {})
    setMemberProgress({ xp, badges })
  }
  function renderMemberBadge(userId) {
    const badges = memberProgress.badges[userId] || []
    if (!badges.length) return null
    const labels = { gamer: 'Gamer', creator: 'Creator', artist: 'Artist', developer: 'Developer', 'community-builder': 'Community Builder', 'active-member': 'Active Member', veteran: 'Veteran', legend: 'Legend' }
    const icons = { gamer: Gamepad2, creator: Sparkles, artist: Star, developer: Activity, 'community-builder': Users, 'active-member': CheckCircle2, veteran: ShieldCheck, legend: Crown }
    return <>{badges.map(badge => {
      const BadgeIcon = icons[badge.badge_key] || Sparkles
      const label = labels[badge.badge_key] || 'Nexora Badge'
      const source = badge.source === 'xp' ? 'Earned through Nexora XP' : 'Awarded by Nexora staff'
      return <span key={badge.badge_key} className={`nexora-earned-badge badge-${badge.badge_key}`} title={`${label} · ${source}`} aria-label={`${label}. ${source}`}><BadgeIcon size={13} strokeWidth={2.2}/></span>
    })}</>
  }
  async function manageGlobalBadge(targetUserId, badgeKey, grant) {
    if (!canAccessStaffTab('badges') || !targetUserId || badgeActionBusy) return
    setBadgeActionBusy(true)
    const { error } = await supabase.rpc('nexora_admin_manage_badge', { _target_user_id: targetUserId, _badge_key: badgeKey, _grant: grant })
    if (error) setNotice(`Could not ${grant ? 'grant' : 'revoke'} badge: ${error.message}`)
    else { await refreshMemberProgress(); setNotice(`${badgeKey.replaceAll('-', ' ')} ${grant ? 'awarded' : 'revoked'}.`) }
    setBadgeActionBusy(false)
  }
  useEffect(() => {
    if (!session?.user?.id) { setMemberProgress({ xp: {}, badges: {} }); return }
    refreshMemberProgress()
    supabase.rpc('nexora_claim_daily_xp').then(({ error }) => { if (!error) refreshMemberProgress() }).catch(() => {})
  }, [session?.user?.id])

  // Refresh badge awards whenever a profile is opened so recently granted badges
  // are visible immediately, even if the profile was already mounted.
  useEffect(() => {
    if (session?.user?.id && selectedProfile?.id) refreshMemberProgress()
  }, [session?.user?.id, selectedProfile?.id])

  async function loadAdminAnalytics() {
    if (!session || !canAccessStaffTab('overview')) return
    setAdminAnalyticsLoading(true)
    const [communitiesResult, auditResult] = await Promise.all([
      supabase.from('communities').select('id, created_at').order('created_at', { ascending: false }),
      canAccessStaffTab('audit')
        ? supabase.from('nexora_global_audit_logs').select('id, actor_id, target_user_id, action, reason, created_at').order('created_at', { ascending: false }).limit(200)
        : Promise.resolve({ data: [], error: null })
    ])
    if (communitiesResult.error || auditResult.error) {
      const firstError = communitiesResult.error || auditResult.error
      setNotice(`Some analytics could not be loaded: ${firstError.message}`)
    }
    setAdminAnalytics({ communities: communitiesResult.data || [], auditLogs: auditResult.data || [] })
    setAdminAnalyticsLoading(false)
  }

  useEffect(() => {
    if (mainView === 'admin' && adminTab === 'overview' && ['owner', 'admin', 'moderator'].includes(userRole)) loadAdminAnalytics()
  }, [session, mainView, adminTab, userRole, staffPermissions])

  async function loadBotCampaigns() {
    if (!session?.user?.id || !canAccessStaffTab('bot')) return
    setBotCampaignsLoading(true)
    const { data, error } = await supabase.from('nexora_bot_campaigns')
      .select('id, created_by, audience_type, target_user_id, title, content, recipient_count, created_at')
      .order('created_at', { ascending: false }).limit(50)
    if (error) { setNotice(`Could not load Nexora Bot history: ${error.message}`); setBotCampaigns([]) }
    else setBotCampaigns(data || [])
    setBotCampaignsLoading(false)
  }

  async function executeNexoraBotSend() {
    if (!canAccessStaffTab('bot') || botSendBusy) return
    const content = botMessageDraft.trim()
    if (!content) { setNotice('Write a message before sending.'); return }
    if (botAudience === 'user' && (!botTargetUserId || botTargetUserId === session.user.id)) { setNotice('Choose another Nexora member.'); return }
    setBotSendBusy(true)
    const { data, error } = await supabase.rpc('nexora_bot_send_message', {
      _target_user_id: botAudience === 'all' ? null : botTargetUserId,
      _title: botMessageTitle.trim() || null,
      _content: content
    })
    setBotSendBusy(false)
    if (error) { setNotice(`Nexora Bot could not send the message: ${error.message}`); return }
    const result = Array.isArray(data) ? data[0] : data
    const count = Number(result?.recipient_count || 0)
    setBotMessageDraft('')
    setBotMessageTitle('')
    setBotConfirmOpen(false)
    setNotice(`Nexora Bot delivered the message to ${count.toLocaleString()} ${count === 1 ? 'member' : 'members'}.`)
    await loadBotCampaigns()
  }

  function submitNexoraBotMessage(event) {
    event.preventDefault()
    if (!canAccessStaffTab('bot') || botSendBusy) return
    if (botAudience === 'all') { setBotConfirmOpen(true); return }
    executeNexoraBotSend()
  }

  async function loadAdminCommunities() {
    if (!session || !canAccessStaffTab('communities')) return
    setAdminCommunitiesLoading(true)
    const { data, error } = await supabase.from('communities').select('id, name, description, icon_url, owner_id, created_at, updated_at').order('created_at', { ascending: false })
    if (error) { setNotice(`Could not load communities: ${error.message}`); setAdminCommunities([]) }
    else {
      const rows = data || []
      setAdminCommunities(rows)
      setSelectedAdminCommunityId(current => rows.some(item => item.id === current) ? current : (rows[0]?.id || ''))
    }
    setAdminCommunitiesLoading(false)
  }

  async function loadAdminCommunityDetails(communityId) {
    if (!communityId || !canAccessStaffTab('communities')) return
    setAdminCommunityLoading(true)
    try {
      const [c, m, r, a, l, b] = await Promise.all([
        supabase.from('channels').select('id,name,type,created_at,user_limit,bitrate').eq('community_id', communityId).order('created_at'),
        supabase.from('community_members').select('user_id,joined_at').eq('community_id', communityId).order('joined_at'),
        supabase.from('community_roles').select('id,name,color,position,permissions,created_at').eq('community_id', communityId).order('position', { ascending: false }),
        supabase.from('community_member_roles').select('user_id,role_id,assigned_by,assigned_at').eq('community_id', communityId),
        supabase.from('community_audit_logs').select('id,actor_id,target_user_id,action,target_type,target_id,details,created_at').eq('community_id', communityId).order('created_at', { ascending: false }).limit(100),
        supabase.from('community_bans').select('user_id,banned_by,reason,created_at').eq('community_id', communityId).order('created_at', { ascending: false }).limit(100)
      ])
      const err = c.error || m.error || r.error || a.error || l.error || b.error
      if (err) throw err
      const channels = c.data || [], members = m.data || []
      const ownerId = adminCommunities.find(x => x.id === communityId)?.owner_id
      const msgs = channels.length ? await supabase.from('messages').select('id,channel_id,user_id,content,created_at,profiles(display_name,avatar_url,user_tag)').in('channel_id', channels.map(x => x.id)).order('created_at', { ascending: false }).limit(200) : { data: [], error: null }
      if (msgs.error) throw msgs.error
      const ids = [...new Set([...(ownerId ? [ownerId] : []), ...members.map(x => x.user_id), ...(msgs.data || []).map(x => x.user_id), ...(l.data || []).flatMap(x => [x.actor_id,x.target_user_id]).filter(Boolean), ...(b.data || []).flatMap(x => [x.user_id,x.banned_by]).filter(Boolean)])]
      const p = ids.length ? await supabase.from('profiles').select('id,display_name,avatar_url,user_tag').in('id', ids) : { data: [], error: null }
      if (p.error) throw p.error
      const profiles = new Map((p.data || []).map(x => [x.id,x]))
      setAdminCommunityData({ channels, members: members.map(x => ({ ...x, profile: profiles.get(x.user_id) || null })), roles: r.data || [], assignments: a.data || [], messages: msgs.data || [], auditLogs: l.data || [], bans: b.data || [], profiles })
    } catch (error) {
      setNotice(`Could not load community details: ${error.message || 'Unknown error'}`)
      setAdminCommunityData({ channels: [], members: [], roles: [], assignments: [], messages: [], auditLogs: [], bans: [], profiles: new Map() })
    } finally { setAdminCommunityLoading(false) }
  }

  useEffect(() => {
    if (mainView === 'admin' && adminTab === 'communities' && ['owner','admin','moderator'].includes(userRole)) loadAdminCommunities()
  }, [session, mainView, adminTab, userRole, staffPermissions])

  useEffect(() => {
    if (mainView === 'admin' && adminTab === 'communities' && selectedAdminCommunityId && ['owner','admin','moderator'].includes(userRole)) loadAdminCommunityDetails(selectedAdminCommunityId)
  }, [session, mainView, adminTab, selectedAdminCommunityId, userRole, staffPermissions])

  async function loadGlobalModeration() {
    if (!session || !(canAccessStaffTab('moderation') || canAccessStaffTab('audit'))) return
    setModerationLoading(true)
    setReportsLoading(true)
    const canModerate = canAccessStaffTab('moderation')
    const canAudit = canAccessStaffTab('audit')
    const [warningsResult, bansResult, auditResult, reportsResult] = await Promise.all([
      canModerate ? supabase.from('nexora_global_warnings')
        .select('id, user_id, issued_by, reason, created_at, expires_at, revoked_at, revoked_by')
        .order('created_at', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
      canModerate ? supabase.from('nexora_global_bans')
        .select('id, user_id, banned_by, reason, created_at, expires_at, revoked_at, revoked_by')
        .order('created_at', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
      canAudit ? supabase.from('nexora_global_audit_logs')
        .select('id, actor_id, target_user_id, action, reason, details, created_at')
        .order('created_at', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
      canModerate ? supabase.from('nexora_global_reports')
        .select('id, reporter_id, reported_user_id, context_type, message_id, content_snapshot, reason, status, resolution_note, reviewed_by, reviewed_at, created_at')
        .order('created_at', { ascending: false }).limit(200) : Promise.resolve({ data: [], error: null })
    ])
    if ((canModerate && (warningsResult.error || bansResult.error)) || (canAudit && auditResult.error)) {
      const firstError = warningsResult.error || bansResult.error || auditResult.error
      setNotice(`Could not load global moderation data: ${firstError.message}`)
    }
    if (reportsResult.error) {
      setGlobalReports([])
      if (reportsResult.error.code !== '42P01' && !String(reportsResult.error.message || '').includes('nexora_global_reports')) setNotice(`Could not load reports: ${reportsResult.error.message}`)
      else setNotice('Reports need the Nexora reports SQL migration. Run the migration included in this PR in Supabase SQL Editor.')
    } else setGlobalReports(reportsResult.data || [])
    setReportsLoading(false)
    setGlobalWarnings(warningsResult.data || [])
    setGlobalBans(bansResult.data || [])
    setGlobalAuditLogs(auditResult.data || [])
    setModerationLoading(false)
  }

  useEffect(() => {
    if (mainView !== 'admin' || adminTab !== 'security' || !canAccessStaffTab('audit')) return
    const subscription = supabase.channel('nexora-security-audit-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nexora_global_audit_logs' }, payload => {
        if (payload?.new?.id) setGlobalAuditLogs(current => [payload.new, ...current.filter(item => item.id !== payload.new.id)].slice(0, 100))
      })
      .subscribe(status => setSecurityFeedLive(status === 'SUBSCRIBED'))
    return () => {
      setSecurityFeedLive(false)
      supabase.removeChannel(subscription)
    }
  }, [mainView, adminTab, userRole, staffPermissions])

  useEffect(() => {
    if (mainView !== 'admin' || !['moderation', 'audit', 'security'].includes(adminTab)) return
    if (adminTab === 'moderation' && !canAccessStaffTab('moderation')) return
    if (['audit', 'security'].includes(adminTab) && !canAccessStaffTab('audit')) return
    loadGlobalModeration()
  }, [session, mainView, adminTab, userRole, staffPermissions])

  function reportDirectMessage(message) {
    if (!message || message.sender_id === session?.user?.id) return
    setDmMenuMessageId('')
    setReportReason('')
    setReportDialogMessage(message)
  }

  async function submitDirectMessageReport(event) {
    event.preventDefault()
    if (!reportDialogMessage || !reportReason.trim() || reportSubmitting) return
    if (reportReason.trim().length > 1000) {
      setNotice('Please keep the report reason under 1000 characters.')
      return
    }
    setReportSubmitting(true)
    try {
      const { error } = await supabase.from('nexora_global_reports').insert({
        reporter_id: session.user.id,
        reported_user_id: reportDialogMessage.sender_id,
        context_type: 'direct_message',
        message_id: String(reportDialogMessage.id),
        content_snapshot: String(reportDialogMessage.content || '').slice(0, 4000),
        reason: reportReason.trim()
      })
      if (error) throw error
      setReportDialogMessage(null)
      setReportReason('')
      setNotice('Report submitted. Nexora staff can now review it.')
    } catch (error) {
      setNotice(`Could not submit report: ${error.message || 'Unknown error'}. Please check the reports table and permissions in Supabase.`)
    } finally {
      setReportSubmitting(false)
    }
  }

  async function updateGlobalReport(report, status) {
    if (!['owner', 'admin', 'moderator'].includes(userRole)) return
    const resolutionNote = status === 'dismissed' ? window.prompt('Optional note explaining why this report is dismissed:', report.resolution_note || '') : (report.resolution_note || '')
    if (status === 'dismissed' && resolutionNote === null) return
    try {
      const { error } = await supabase.from('nexora_global_reports').update({
        status,
        resolution_note: resolutionNote?.trim() || null,
        reviewed_by: session.user.id,
        reviewed_at: new Date().toISOString()
      }).eq('id', report.id)
      if (error) throw error
      setGlobalReports(current => current.map(item => item.id === report.id ? { ...item, status, resolution_note: resolutionNote?.trim() || null, reviewed_by: session.user.id, reviewed_at: new Date().toISOString() } : item))
      setNotice(status === 'resolved' ? 'Report marked as resolved.' : 'Report dismissed.')
    } catch (error) {
      setNotice(`Could not update report: ${error.message || 'Unknown error'}`)
    }
  }

  async function submitGlobalModeration(action) {
    if (!canAccessStaffTab('manage_moderation')) return
    if (!moderationTargetId || !globalModerationReason.trim()) {
      setNotice('Choose a member and enter a reason before continuing.')
      return
    }
    const expiresAt = moderationExpiresAt ? new Date(moderationExpiresAt).toISOString() : null
    if (moderationExpiresAt && (!Number.isFinite(new Date(moderationExpiresAt).getTime()) || new Date(moderationExpiresAt).getTime() <= Date.now())) {
      setNotice('The expiry date must be in the future.')
      return
    }
    setGlobalModerationBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('nexora-moderation', {
        body: {
          action,
          target_user_id: moderationTargetId,
          reason: globalModerationReason.trim(),
          expires_at: expiresAt
        }
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      setGlobalModerationReason('')
      setModerationExpiresAt('')
      setNotice(action === 'issue_warning' ? 'Global warning issued.' : 'Global ban issued.')
      await loadGlobalModeration()
    } catch (error) {
      setNotice(`Moderation action failed: ${error.message || 'Unknown error'}`)
    } finally {
      setGlobalModerationBusy(false)
    }
  }

  async function revokeGlobalModeration(action, recordId) {
    if (!canAccessStaffTab('manage_moderation') || !recordId) return
    setGlobalModerationBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('nexora-moderation', {
        body: { action, [action === 'revoke_warning' ? 'warning_id' : 'ban_id']: recordId }
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      setNotice(action === 'revoke_warning' ? 'Global warning revoked.' : 'Global ban revoked.')
      await loadGlobalModeration()
    } catch (error) {
      setNotice(`Could not revoke moderation action: ${error.message || 'Unknown error'}`)
    } finally {
      setGlobalModerationBusy(false)
    }
  }

  async function changeMemberRole(memberId, nextRole) {
    if (userRole !== 'owner' || memberId === session.user.id) return
    if (!['admin', 'moderator', 'member'].includes(nextRole)) return
    setRoleSavingId(memberId)
    const { data, error } = await supabase
      .from('nexora_user_roles')
      .update({ role: nextRole })
      .eq('user_id', memberId)
      .select('user_id, role')
      .maybeSingle()
    if (error) {
      setNotice(`Could not update role: ${error.message}`)
    } else if (!data) {
      setNotice('Role was not changed. Check the Owner permissions in Supabase.')
    } else {
      setAdminRoles(current => current.map(item => item.user_id === memberId ? { ...item, role: data.role } : item))
      setNotice(`Member role updated to ${nextRole}.`)
    }
    setRoleSavingId('')
  }

  function getMembershipPriceLabel(planKey) {
    const price = membershipPrices.find(item => item.plan_key === planKey && item.billing_interval === membershipBillingInterval)
    if (!price || !Number.isFinite(Number(price.amount_minor)) || Number(price.amount_minor) <= 0) return 'Price not configured'
    const formatted = new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency || 'EUR' }).format(Number(price.amount_minor) / 100)
    return `${formatted} / ${membershipBillingInterval === 'monthly' ? 'month' : 'year'}`
  }

  const hasCurrentBillingSubscription = membershipSubscriptions.some(item => ['active', 'trialing', 'past_due'].includes(item.status))
  const activeStripeSubscription = membershipSubscriptions.find(item => item.provider === 'stripe' && item.provider_customer_id && ['active', 'trialing', 'past_due'].includes(item.status)) || null

  async function openStripeBillingUrl(rawUrl, expectedHost) {
    const parsedUrl = new URL(rawUrl)
    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== expectedHost || parsedUrl.username || parsedUrl.password) {
      throw new Error('Stripe returned an unexpected billing URL. The link was not opened.')
    }
    if (window.nexoraDesktop?.openBillingUrl) {
      const result = await window.nexoraDesktop.openBillingUrl(parsedUrl.toString())
      if (result?.ok === false) throw new Error(result.error || 'Could not open the Stripe page.')
      return
    }
    const popup = window.open(parsedUrl.toString(), '_blank')
    if (!popup) throw new Error('Your browser blocked the Stripe page. Allow pop-ups for Nexora and try again.')
    popup.opener = null
  }

  async function startMembershipCheckout(planKey) {
    if (!session?.user?.id || !['plus', 'plus_max'].includes(planKey)) return
    if (hasCurrentBillingSubscription) {
      setNotice('You already have an active subscription. Use Billing settings to manage it.')
      return
    }
    if (membershipCoreEntitlements?.membership_source === 'admin') {
      setNotice('This membership is managed by Nexora staff and cannot be changed through checkout.')
      return
    }
    const selectedPrice = membershipPrices.find(item => item.plan_key === planKey && item.billing_interval === membershipBillingInterval && item.provider_price_id && Number(item.amount_minor) > 0)
    if (!selectedPrice) {
      setNotice('This plan is not available for checkout yet. A Nexora test price has not been configured.')
      return
    }
    setMembershipCheckoutBusy(planKey)
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout-session', {
        body: { plan_key: planKey, billing_interval: membershipBillingInterval }
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      if (!data?.url) throw new Error('Stripe did not return a checkout link.')
      await openStripeBillingUrl(data.url, 'checkout.stripe.com')
      setNotice('Stripe test checkout opened in your browser. After finishing or canceling, return to Nexora and refresh your membership status.')
    } catch (error) {
      setNotice(`Could not start Stripe checkout: ${error.message || 'Unknown error'}`)
    } finally {
      setMembershipCheckoutBusy('')
    }
  }

  async function openMembershipBillingPortal() {
    if (!activeStripeSubscription || membershipPortalBusy) return
    setMembershipPortalBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('create-portal-session', { body: {} })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      if (!data?.url) throw new Error('Stripe did not return a billing portal link.')
      await openStripeBillingUrl(data.url, 'billing.stripe.com')
    } catch (error) {
      setNotice(`Could not open Stripe billing settings: ${error.message || 'Unknown error'}`)
    } finally {
      setMembershipPortalBusy(false)
    }
  }

  async function refreshMembershipStatus() {
    if (!session?.user?.id || membershipRefreshBusy) return
    setMembershipRefreshBusy(true)
    try {
      const [entitlementResult, subscriptionResult, auditResult] = await Promise.all([
        supabase.rpc('nexora_get_my_membership_entitlements'),
        supabase.from('nexora_billing_subscriptions').select('id, plan_key, billing_interval, provider, provider_customer_id, status, current_period_start, current_period_end, trial_started_at, trial_ends_at, cancel_at_period_end, canceled_at, created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('nexora_membership_audit_log').select('id, event_type, plan_key, source, created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10)
      ])
      if (entitlementResult.error) throw entitlementResult.error
      const entitlement = Array.isArray(entitlementResult.data) ? entitlementResult.data[0] : entitlementResult.data
      setMembershipCoreEntitlements(entitlement || null)
      if (!subscriptionResult.error) setMembershipSubscriptions(subscriptionResult.data || [])
      if (!auditResult.error) setMembershipAudit(auditResult.data || [])
      setNotice('Membership status refreshed.')
    } catch (error) {
      setNotice(`Could not refresh membership status: ${error.message || 'Unknown error'}`)
    } finally {
      setMembershipRefreshBusy(false)
    }
  }

  useEffect(() => {
    if (!activeCommunityId) { setCommunityServerTag(null); return }
    let cancelled = false
    supabase.from('communities').select('server_tag,server_tag_icon_url,is_public').eq('id', activeCommunityId).maybeSingle().then(({ data }) => {
      if (!cancelled) { setCommunityServerTag(data || null); setServerTagDraft(data?.server_tag || ''); setServerTagIconDraft(SERVER_TAG_GLYPHS.some(icon => icon.value === data?.server_tag_icon_url) ? data.server_tag_icon_url : 'nova') }
    })
    return () => { cancelled = true }
  }, [activeCommunityId])

  const onlineCount = onlineMembers.length
  const onlineIds = new Set(onlineMembers.map(member => member.user_id))
  const getMemberPresenceStatus = userId => {
    const member = onlineMembers.find(item => item.user_id === userId)
    return member ? normalizePresenceStatus(member.status) : 'offline'
  }
  const currentPresenceStatus = normalizePresenceStatus(profile?.status) === 'online' && automaticallyIdle ? 'idle' : normalizePresenceStatus(profile?.status)

const communityRoster = allMembers.filter(member => communityMemberIds.includes(member.id))
const onlineList = communityRoster.filter(member => onlineIds.has(member.id))
const offlineList = communityRoster.filter(member => !onlineIds.has(member.id))
  const adminAnalyticsDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))
    const key = date.toLocaleDateString('en-CA')
    const communityCount = adminAnalytics.communities.filter(item => item.created_at && new Date(item.created_at).toLocaleDateString('en-CA') === key).length
    const moderationCount = adminAnalytics.auditLogs.filter(item => item.created_at && new Date(item.created_at).toLocaleDateString('en-CA') === key).length
    return { key, label: date.toLocaleDateString([], { weekday: 'short' }), communityCount, moderationCount }
  })
  const maxCommunityGrowth = Math.max(1, ...adminAnalyticsDays.map(day => day.communityCount))
  const maxModerationActivity = Math.max(1, ...adminAnalyticsDays.map(day => day.moderationCount))

  function renderTextChannel(c) {
    return <div
      className={`nexora-sidebar-channel-row nexora-sidebar-draggable-row ${draggedSidebarItem?.id === c.id ? 'is-dragging' : ''}`}
      key={c.id}
      draggable={canManageChannels}
      onDragStart={event => { event.stopPropagation(); startSidebarDrag(event, { kind: 'channel', id: c.id }) }}
      onDragOver={event => { if (canManageChannels) event.preventDefault() }}
      onDrop={event => {
        if (!canManageChannels) return
        event.preventDefault()
        event.stopPropagation()
        const item = readSidebarDrag(event)
        if (item?.kind === 'channel') dropSidebarChannelOnChannel(item.id, c.id)
      }}
      onDragEnd={() => setDraggedSidebarItem(null)}
    >
      <button type="button" className={`channel-link ${activeChannel === c.id && mainView === 'channels' ? 'active' : ''}`} onClick={() => { setMainView('channels'); setActiveChannel(c.id) }} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 220)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 70)); setChannelContextMenu({ kind: "channel", channel: c, x, y }) }}><Hash size={17}/><span>{c.name}</span>{c.is_private && <Lock size={13} className="nexora-private-channel-icon" aria-label="Private channel"/>}</button>
      {canManageChannels && <button type="button" className="nexora-channel-gear" title={`Settings for #${c.name}`} aria-label={`Settings for #${c.name}`} onClick={() => { loadCommunityRoles(); setChannelSettingsTarget({ channel: c }) }}><Settings size={14}/></button>}
    </div>
  }

  function renderVoiceChannel(c) {
    return (
      <div key={c.id} draggable={canManageChannels} className={`nexora-sidebar-voice-group nexora-sidebar-draggable-row ${c.type === 'stage' ? 'is-stage-channel' : ''} ${draggedSidebarItem?.id === c.id ? 'is-dragging' : ''}`} onDragStart={event => { event.stopPropagation(); startSidebarDrag(event, { kind: 'channel', id: c.id }) }} onDragOver={event => { if (canManageChannels) event.preventDefault() }} onDrop={event => { if (!canManageChannels) return; event.preventDefault(); event.stopPropagation(); const item = readSidebarDrag(event); if (item?.kind === 'channel') dropSidebarChannelOnChannel(item.id, c.id) }} onDragEnd={() => setDraggedSidebarItem(null)}>
          <div className="nexora-sidebar-channel-row"><button type="button" className={`channel-link voice-channel-link ${activeVoiceChannelId === c.id && mainView === 'voice-room' ? 'active' : ''}`} onClick={() => openVoiceChannel(c)} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 220)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 70)); setChannelContextMenu({ kind: "channel", channel: c, x, y }) }}>{c.type === 'stage' ? <AudioLines size={17}/> : <Headphones size={17}/>}<span className="nexora-sidebar-voice-name">{c.name}</span>{c.is_private && <Lock size={13} className="nexora-private-channel-icon" aria-label="Private channel"/>}{(joinedVoiceChannelId === c.id ? voiceMembers.length : (voiceMembersByChannel[c.id] || []).length) > 0 && <span className="nexora-sidebar-voice-count">{joinedVoiceChannelId === c.id ? voiceMembers.length : (voiceMembersByChannel[c.id] || []).length}</span>}</button>{canManageChannels && <button type="button" className="nexora-channel-gear" title={`Settings for ${c.name}`} aria-label={`Settings for ${c.name}`} onClick={() => { loadCommunityRoles(); setChannelSettingsTarget({ channel: c }) }}><Settings size={14}/></button>}</div>
          {(joinedVoiceChannelId === c.id ? voiceMembers : (voiceMembersByChannel[c.id] || [])).length > 0 && <div className="nexora-sidebar-voice-members">{(joinedVoiceChannelId === c.id ? voiceMembers : (voiceMembersByChannel[c.id] || [])).map(member => {
            const liveStream = joinedVoiceChannelId === c.id ? voiceLiveShares[member.user_id] : null
            const isLive = joinedVoiceChannelId === c.id && voiceLiveUsers[member.user_id]
            return <div className="nexora-sidebar-voice-member-wrap" key={member.user_id}>
              <div className="nexora-sidebar-voice-member">
                <button type="button" className="nexora-member-profile-trigger nexora-voice-profile-trigger" onClick={event => openMemberProfilePreview(member, event, true)} onContextMenu={event => openMemberContextMenu(member, event, true)} title={`View ${member.display_name || 'member'}'s profile · right-click for actions`}>
                  <span className={`nexora-speaking-avatar ${member.is_speaking ? 'is-speaking' : ''}`}><Avatar name={member.display_name} url={member.avatar_url}/></span>
                  <span>{member.display_name}{member.user_id === session?.user?.id ? ' (You)' : ''}</span>
                </button>
                {isLive && <span className="nexora-live-badge"><i/> LIVE</span>}
                <span className="nexora-voice-member-flags">{member.mic_muted && <MicOff size={13} title="Muted" aria-label="Muted"/>}{member.deafened && <VolumeX size={13} title="Deafened" aria-label="Deafened"/>}</span>
                <i title="Connected"/>
              </div>
              {liveStream && <div className="nexora-live-hover-preview" role="tooltip">
                <div className="nexora-live-hover-preview-top"><strong>{member.display_name || 'Nexora member'}</strong><span><i/> LIVE</span></div>
                <video autoPlay muted playsInline ref={element => { if (element && element.srcObject !== liveStream) element.srcObject = liveStream }}/>
                <small>Screen share · Hover preview</small>
              </div>}
            </div>
          })}</div>}
        </div>
    )
  }

  if (typeof window !== 'undefined' && window.location.pathname.endsWith('/nexora-overlay.html')) return <NexoraOverlayPage/>
  if (!isSupabaseConfigured) return <SetupScreen/>
  if (authLoading) return <div className="loading-screen"><LoaderCircle className="spin" size={28}/><span>Connecting to Nexora…</span></div>
  if (!session) return <AuthScreen/>

  return <main className={`app-shell ${homeMode ? 'nexora-home-mode' : ''}`} style={{ '--nexora-user-accent': isNexoraPlus ? appearanceSettings.accent : '#8b7cff', '--nexora-user-background': isNexoraPlus && appearanceSettings.theme === 'custom' ? appearanceSettings.background : undefined }} onMouseDown={event => { if (mainView === 'voice-settings' && !event.target.closest?.('.chat-panel.nexora-chat-panel-voice-settings')) setMainView(joinedVoiceChannelId ? 'voice-room' : 'channels') }}>
    <div
      className="nexora-remote-audio"
      aria-hidden="true"
      style={{ position: 'fixed', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      {Object.entries(remoteVoiceStreams).map(([peerId, stream]) => <audio
        key={peerId}
        autoPlay
        playsInline
        muted={voiceDeafened}
        ref={element => {
          if (element) {
            voiceAudioElementsRef.current.set(peerId, element)
            element.volume = Math.max(0, Math.min(1, Number(voiceAudioSettings.outputVolume) / 100))
            if (element.srcObject !== stream) {
              element.srcObject = stream
              element.play?.().catch(() => {})
            }
            if (typeof element.setSinkId === 'function' && element.dataset.sinkId !== voiceAudioSettings.outputDeviceId) {
              element.setSinkId(voiceAudioSettings.outputDeviceId === 'default' ? '' : voiceAudioSettings.outputDeviceId)
                .then(() => { element.dataset.sinkId = voiceAudioSettings.outputDeviceId })
                .catch(error => setVoiceSettingsError(`Could not select speaker: ${error.message || 'Unsupported device'}`))
            }
          } else voiceAudioElementsRef.current.delete(peerId)
        }}
      />)}
    </div>
    <input
      ref={avatarInputRef}
      type="file"
      accept="image/*"
      hidden
      onChange={uploadAvatar}
    />
    <input ref={bannerInputRef} type="file" accept="image/*" hidden onChange={uploadBanner} />
    <aside className="server-rail"><button className={`brand-mark ${homeMode ? 'active' : ''}`} title="Nexora Home · Friends" onClick={() => { setHomeMode(true); setMainView('friends'); setFriendsTab('all'); setActiveDm(null) }}>N<span>.</span></button>
      {dmConversations.some(conversation => !closedDmIds.has(conversation.id) && (Number(dmUnreadCounts[conversation.id]) || 0) > 0) && <div className="dm-rail-list" aria-label="Unread direct messages">
        {dmConversations.filter(conversation => !closedDmIds.has(conversation.id) && (Number(dmUnreadCounts[conversation.id]) || 0) > 0).map(conversation => {
          const otherId = conversation.user_one === session.user.id ? conversation.user_two : conversation.user_one
          const member = allMembers.find(item => item.id === otherId)
          const unreadCount = Number(dmUnreadCounts[conversation.id]) || 0
          return <button
            key={conversation.id}
            type="button"
            className={`dm-rail-item ${mainView === 'dm' && activeDm?.id === conversation.id ? 'active' : ''} ${unreadCount > 0 ? 'has-unread' : ''}`}
            title={`${getFriendDisplayName(member)}${unreadCount > 0 ? ` · ${unreadCount} unread` : ''}`}
            aria-label={`Open DM with ${getFriendDisplayName(member)}${unreadCount > 0 ? `, ${unreadCount} unread messages` : ''}`}
            onClick={() => {
              setHomeMode(true)
              setMainView('dm')
              setDmTab(conversation.status === 'pending' && conversation.requested_by !== session.user.id ? 'requests' : 'messages')
              setActiveDm(conversation)
            }}
          >
            <Avatar name={getFriendDisplayName(member)} url={member?.avatar_url} seed={otherId} className="dm-rail-avatar"/>
            {unreadCount > 0 && <i className="dm-rail-unread">{unreadCount > 99 ? '99+' : unreadCount}</i>}
          </button>
        })}
      </div>}
      <div className="rail-divider"/>
      {communities.map((community, index) => <button key={community.id} className={`server-icon ${!homeMode && activeCommunityId === community.id ? 'selected' : ''}`} title={community.name} onClick={() => { setHomeMode(false); setActiveCommunityId(community.id); setMainView('channels') }}>{community.icon_url ? <img src={community.icon_url} alt=""/> : (community.name || 'N').slice(0, 1).toUpperCase()}</button>)}<button className="add-server" title={platformFeatureFlags.new_community_creation === false ? 'Join a community' : 'Add a community'} onClick={() => { setCommunityMode(platformFeatureFlags.new_community_creation === false ? 'join' : 'create'); setCommunityModal(true) }}><Plus size={20}/></button><button className={`explore ${mainView === 'discover' ? 'active' : ''}`} title="Explore communities and people" onClick={() => { setHomeMode(true); setMainView('discover'); setActiveDm(null) }}><Compass size={19}/></button>
      <div className="rail-bottom"><button onClick={() => setNotice('Nexora support is coming soon')}><CircleHelp size={18}/></button></div>
    </aside>
    <aside className="channel-sidebar" onContextMenu={event => { if (homeMode || !activeCommunity || event.target.closest(".nexora-sidebar-channel-row, .nexora-sidebar-category-heading, .sidebar-section, .nexora-sidebar-voice-members, button")) return; event.preventDefault(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 274)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 190)); setChannelContextMenu({ kind: "sidebar", x, y }) }}>
      <div className={`nexora-server-header ${activeCommunity?.banner_url && !homeMode ? "has-banner" : ""}`}>
        {activeCommunity?.banner_url && !homeMode && <div className="nexora-server-sidebar-banner"><img src={activeCommunity.banner_url} alt="" /></div>}
          <div className="workspace-switch-wrap">
        <button type="button" className="workspace-switch" aria-expanded={communityMenuOpen} onClick={() => setCommunityMenuOpen(open => !open)}>
          <span className="workspace-logo">{activeCommunity?.icon_url ? <img src={activeCommunity.icon_url} alt=""/> : (activeCommunity?.name || 'N').slice(0, 1).toUpperCase()}</span>
          <span className="workspace-name">{activeCommunity?.name || 'Community'}<small>Community</small></span>
          <ChevronDown size={16}/>
        </button>
        <button type="button" className="nexora-server-invite" title="Invite people" aria-label="Invite people" onClick={() => createCommunityInvite()}><UserPlus size={18}/></button>
        {communityMenuOpen && activeCommunity && <>
          <button className="community-menu-dismiss" aria-label="Close community menu" onClick={() => setCommunityMenuOpen(false)}/>
          <div className="community-context-menu">
            {platformFeatureFlags.nexora_elevate !== false && <button type="button" onClick={() => { setMainView('elevate'); setCommunityMenuOpen(false) }}><Zap size={17}/> Nexora Elevate</button>}
            <div className="community-menu-divider"/>
            {activeCommunity.owner_id === session.user.id ? <>
              <button type="button" onClick={() => createCommunityInvite()}><UserPlus size={17}/> Invite to Server</button>
              <button type="button" onClick={openCommunitySettings}><Settings size={17}/> Server Settings</button>
              <button type="button" onClick={() => { setMainView('channels'); setModal(true); setCommunityMenuOpen(false) }}><PlusCircle size={17}/> Create Channel</button>
              <button type="button" onClick={() => { setCreateCategoryName(''); setCreateCategoryError(''); setCreateCategoryOpen(true); setCommunityMenuOpen(false) }}><FolderPlus size={17}/> Create Category</button>
              <button type="button" onClick={() => { setNotice('Community events are coming soon'); setCommunityMenuOpen(false) }}><CalendarPlus size={17}/> Create Event</button>
              <button type="button" onClick={openAppDirectory}><Sparkles size={17}/> App Directory</button>
              <div className="community-menu-divider"/>
              <button type="button" onClick={() => { setNotice('Notification settings are coming soon'); setCommunityMenuOpen(false) }}><Bell size={17}/> Notification Settings</button>
              <button type="button" onClick={() => { setNotice('Privacy settings are coming soon'); setCommunityMenuOpen(false) }}><ShieldCheck size={17}/> Privacy Settings</button>
              <div className="community-menu-divider"/>
              <button type="button" onClick={() => { openOwnProfileEditor(); setCommunityMenuOpen(false) }}><Pencil size={17}/> Edit Profile <ChevronRight className="community-menu-chevron" size={15}/></button>
              <button type="button" onClick={() => { setNotice('Muted channel controls are coming soon'); setCommunityMenuOpen(false) }}><EyeOff size={17}/> Hide Muted Channels</button>
              <div className="community-menu-divider"/>
            </> : canManageCommunityRoles ? <>
              <button type="button" onClick={() => createCommunityInvite()}><UserPlus size={17}/> Invite to Server</button>
              <button type="button" onClick={openCommunitySettings}><Settings size={17}/> Role Settings</button>
              <div className="community-menu-divider"/>
            </> : <>
              <button type="button" onClick={() => createCommunityInvite()}><UserPlus size={17}/> Invite to Server</button>
              <div className="community-menu-divider"/>
            </>}
            <button type="button" onClick={() => createCommunityInvite(true)}><Info size={17}/> Copy Server Info <ChevronRight className="community-menu-chevron" size={15}/></button>
          </div>
        </>}
      </div>
</div>
      {!homeMode && activeCommunity && <section className="nexora-server-boost-goal" aria-label="Nexora Elevate server boost progress">
        <button type="button" className="nexora-server-boost-open" onClick={() => setMainView('elevate')}>
          <div className="nexora-server-boost-heading"><span><Zap size={13}/> Nexora Elevate</span><strong>{elevateBoostCount} Boosts · Level {elevateLevel}</strong></div>
          <div className="nexora-server-boost-track" role="progressbar" aria-label="Server boost progress" aria-valuemin={0} aria-valuemax={elevateNextLevelTarget} aria-valuenow={Math.min(elevateBoostCount, elevateNextLevelTarget)}><span style={{ width: `${elevateProgress}%` }}/></div>
          <div className="nexora-server-boost-caption">{elevateLevel === 3 ? 'Maximum server level reached' : `${Math.max(0, elevateNextLevelTarget - elevateBoostCount)} boosts to reach Level ${elevateLevel + 1}`}</div>
        </button>
      </section>}
      <div className="sidebar-search" onClick={() => setSearchOpen(v => !v)}><Search size={15}/><span>Search messages</span><kbd>Ctrl K</kbd></div>
      {searchOpen && <input className="search-input" autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search this channel…"/>}
      {homeMode && <>
        <button className={`nexora-friends-nav ${mainView === 'friends' ? 'active' : ''}`} onClick={() => { setMainView('friends'); setActiveDm(null) }}><Users size={17}/> Friends {friendRequests.filter(r => r.friend_id === session.user.id).length > 0 ? <span className="nexora-friend-nav-badge">{friendRequests.filter(r => r.friend_id === session.user.id).length}</span> : <span>{friends.length}</span>}</button>
        <button className={`nexora-friends-nav ${mainView === 'dm' ? 'active' : ''}`} onClick={() => { setMainView('dm'); setActiveDm(null) }}><MessageSquare size={17}/> Direct Messages</button>
        {pendingGlobalWarnings.length > 0 && <button className={`nexora-friends-nav nexora-system-nav ${mainView === 'system' ? 'active' : ''}`} onClick={() => { setMainView('system'); setActiveDm(null) }}><ShieldAlert size={17}/> Nexora System <span className="nexora-friend-nav-badge">{pendingGlobalWarnings.length}</span></button>}
      </>}
      {homeMode && <div className="nexora-home-dm-list">
        <div className="nexora-home-dm-heading"><span>DIRECT MESSAGES</span><button title="Find people" onClick={() => { setMainView('friends'); setActiveDm(null) }}><Plus size={16}/></button></div>
        <div className="nexora-home-dm-tabs"><button className={dmTab === 'messages' ? 'active' : ''} onClick={() => { setDmTab('messages'); setActiveDm(null); setMainView('dm') }}>All</button><button className={dmTab === 'requests' ? 'active' : ''} onClick={() => { setDmTab('requests'); setActiveDm(null); setMainView('dm') }}>Requests{dmConversations.filter(c => !closedDmIds.has(c.id) && c.status === 'pending' && c.requested_by !== session.user.id).length > 0 ? ` (${dmConversations.filter(c => !closedDmIds.has(c.id) && c.status === 'pending' && c.requested_by !== session.user.id).length})` : ''}</button></div>
{botMessages.length > 0 && !botDmClosed && <div className="nexora-home-dm-row"><button type="button" className={`nexora-home-dm-item nexora-bot-dm-entry ${mainView === 'nexora-bot' ? 'active' : ''}`} onClick={() => { setHomeMode(true); setMainView('nexora-bot'); setActiveDm(null) }}><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><span><strong>Nexora Bot <i className="nexora-bot-badge">BOT</i></strong><small>Official Nexora assistant</small></span></button><button type="button" className="nexora-home-dm-close" aria-label="Close Nexora Bot DM" title="Close DM" onClick={closeNexoraBotDm}><X size={14}/></button></div>}
        {dmConversations.filter(c => !closedDmIds.has(c.id) && (dmTab === 'messages' ? (c.status === 'accepted' || c.requested_by === session.user.id) : (c.status === 'pending' && c.requested_by !== session.user.id))).map(conversation => { const otherId = conversation.user_one === session.user.id ? conversation.user_two : conversation.user_one; const member = allMembers.find(m => m.id === otherId); const displayName = getFriendDisplayName(otherId); return <div key={conversation.id} className="nexora-home-dm-row"><button type="button" className={`nexora-home-dm-item ${activeDm?.id === conversation.id ? 'active' : ''}`} onClick={() => { setMainView('dm'); setActiveDm(conversation) }} onContextMenu={event => openDmContextMenu(conversation, member || { id: otherId }, event)} title={`Open ${displayName} · right-click for actions`}><Avatar name={displayName} url={member?.avatar_url}/><span><strong>{pinnedFriends.some(item => item.friend_id === otherId) && <Pin className="nexora-dm-pinned-icon" size={12}/>} {displayName}</strong><small>{userTagLabel(member?.user_tag)}{conversation.status === 'pending' ? ' · Pending' : ''}</small></span></button><button type="button" className="nexora-home-dm-close" aria-label={`Close DM with ${displayName}`} title="Close DM" onClick={() => closeDmConversation(conversation)}><X size={14}/></button></div> })}
        {!dmConversations.some(c => !closedDmIds.has(c.id) && (dmTab === 'messages' ? (c.status === 'accepted' || c.requested_by === session.user.id) : (c.status === 'pending' && c.requested_by !== session.user.id))) && <p className="nexora-home-dm-empty">{dmTab === 'requests' ? 'No requests yet' : 'No conversations yet'}</p>}
      </div>}
      {!homeMode && <>
        <div className="sidebar-section" onDragOver={event => { if (canManageChannels) event.preventDefault() }} onDrop={event => { if (!canManageChannels) return; event.preventDefault(); const item = readSidebarDrag(event); if (item?.kind === 'channel') dropSidebarChannelOnCategory(item.id, null) }}><span>TEXT CHANNELS</span><button title="Create text channel" onClick={() => { setNewChannelType('text'); setModal(true) }}><Plus size={16}/></button></div>
        {textChannels.filter(channel => !channel.category_id).sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)).map(renderTextChannel)}
        {!textChannels.length && <div className="empty-sidebar">No text channels yet.</div>}
        <div className="sidebar-section voice-title" onDragOver={event => { if (canManageChannels) event.preventDefault() }} onDrop={event => { if (!canManageChannels) return; event.preventDefault(); const item = readSidebarDrag(event); if (item?.kind === 'channel') dropSidebarChannelOnCategory(item.id, null) }}><span>VOICE &amp; STAGE</span><button title="Create voice room" onClick={() => { setNewChannelType('voice'); setModal(true) }}><Plus size={16}/></button></div>
        {voiceChannels.filter(channel => !channel.category_id).sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)).map(renderVoiceChannel)}
        {!voiceChannels.length && <div className="empty-sidebar voice-empty-sidebar">No voice rooms yet.</div>}
        {channelCategories.map(category => <section className={`nexora-sidebar-category nexora-sidebar-draggable-category ${draggedSidebarItem?.id === category.id ? 'is-dragging' : ''}`} key={category.id} onDragOver={event => { if (canManageChannels) event.preventDefault() }} onDrop={event => { if (!canManageChannels) return; event.preventDefault(); event.stopPropagation(); const item = readSidebarDrag(event); if (item?.kind === 'category') reorderSidebarCategories(item.id, category.id); else if (item?.kind === 'channel') dropSidebarChannelOnCategory(item.id, category.id) }} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 274)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 220)); setChannelContextMenu({ kind: "category", category, x, y }) }}><div className="nexora-sidebar-category-heading" onContextMenu={event => { event.preventDefault(); event.stopPropagation(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 274)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 220)); setChannelContextMenu({ kind: "category", category, x, y }) }}><span draggable={canManageChannels} onDragStart={event => startSidebarDrag(event, { kind: 'category', id: category.id })} onDragEnd={() => setDraggedSidebarItem(null)}>{category.name.toUpperCase()}</span>{canManageChannels && <><button type="button" className="nexora-category-add-channel" title={`Create a channel in ${category.name}`} aria-label={`Create a channel in ${category.name}`} onClick={event => { event.stopPropagation(); const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 230)); const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 112)); setChannelContextMenu({ kind: "category-create", categoryId: category.id, x, y }) }}><Plus size={14}/></button><button type="button" title={`Edit ${category.name} category`} onClick={() => { loadCommunityRoles(); setChannelSettingsTarget({ category }) }}><Settings size={13}/></button></>}</div>{textChannels.filter(channel => channel.category_id === category.id).sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)).map(renderTextChannel)}{voiceChannels.filter(channel => channel.category_id === category.id).sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)).map(renderVoiceChannel)}</section>)}
      </>}
      <div className="sidebar-spacer"/>
      {/* v1.22.1: removed the legacy connection card; the Discord-style panel below is the single voice panel. */}
      {joinedVoiceChannelId && <div className="nexora-discord-voice-panel">
        <div className="nexora-discord-voice-status">
          <span className="nexora-discord-voice-waves"><AudioLines size={18}/></span>
          <span className="nexora-discord-voice-status-copy"><strong>{voicePresenceStatus === 'connected' ? 'Voice Connected' : voicePresenceStatus === 'connecting' ? 'Connecting…' : 'Voice connection issue'}</strong><small>{channels.find(channel => channel.id === joinedVoiceChannelId)?.name || 'Voice room'} / {activeCommunity?.name || 'Community'}</small></span>
          <span className="nexora-discord-voice-activity" title={`${voiceMembers.length} connected`}><AudioLines size={19}/></span>
          <button type="button" className="nexora-discord-disconnect" title="Disconnect" aria-label="Disconnect from voice" onClick={leaveVoiceRoom}><PhoneOff size={17}/></button>
        </div>
        <div className="nexora-discord-voice-actions">
          <button type="button" title="Camera controls coming soon" onClick={() => setNotice('Camera sharing is coming soon to Nexora.')}><VideoOff size={19}/></button>
          <button type="button" title="Share your screen" aria-label="Share your screen" onClick={() => { if (joinedVoiceChannelId && voicePresenceStatus === 'connected') { setActiveVoiceChannelId(joinedVoiceChannelId); setMainView('voice-room'); screenSharePickerPendingRef.current = true; screenShareOpenPickerRef.current?.() } else { setNotice('Join a voice room before sharing your screen.') } }}><MonitorUp size={19}/></button>
          <button type="button" title="Activities coming soon" onClick={() => setNotice('Voice activities are coming soon to Nexora.')}><Sparkles size={19}/></button>
          <button type="button" title="Open soundboard" aria-label="Open soundboard" aria-expanded={voiceSoundboardOpen} className={voiceSoundboardOpen ? 'active' : ''} onClick={() => setVoiceSoundboardOpen(open => !open)}><Volume2 size={19}/></button>
        </div>
        {voiceSoundboardOpen && <div className="nexora-voice-soundboard">
          <div className="nexora-voice-soundboard-heading"><div><strong>Soundboard</strong><small>{voiceSoundboardEnabled ? 'Shared with this voice room' : 'Paused by a moderator'}</small></div><button type="button" aria-label="Close soundboard" onClick={() => setVoiceSoundboardOpen(false)}><X size={15}/></button></div>
          <div className="nexora-voice-soundboard-grid">
            {VOICE_SOUNDBOARD_SOUNDS.map(sound => <button type="button" key={sound.id} disabled={!voiceSoundboardEnabled || voicePresenceStatus !== 'connected'} onClick={() => playVoiceSoundboard(sound.id)}><span>{sound.symbol}</span>{sound.label}</button>)}
          </div>
          <label className="nexora-voice-soundboard-volume"><span>Playback volume</span><strong>{voiceSoundboardVolume}%</strong><input type="range" min="0" max="100" step="5" value={voiceSoundboardVolume} onChange={event => setVoiceSoundboardVolume(Number(event.target.value))}/></label>
          {(isCommunityOwnerOrGlobalOwner || ['owner', 'admin', 'moderator'].includes(userRole) || myHighestCommunityRole?.permissions?.manage_channels === true) && <button type="button" className="nexora-voice-soundboard-moderate" onClick={toggleVoiceSoundboardEnabled}>{voiceSoundboardEnabled ? 'Pause soundboard for connected members' : 'Enable soundboard for connected members'}</button>}
          <p>2.5-second cooldown. Volume is local; moderator pause applies to connected members.</p>
        </div>}
      </div>}
      <div className="nexora-account-menu-wrap nexora-discord-account-wrap">
        {accountMenuOpen && <div className="nexora-account-dropdown">
          <div className="nexora-account-dropdown-heading"><strong>{profile?.display_name || 'Nexora user'}</strong><small>{userTagLabel(profile?.user_tag)} · {userRole ? userRole.toUpperCase() : 'MEMBER'}</small></div>
          <div className="nexora-presence-picker">
            <span className="nexora-presence-picker-label">SET YOUR STATUS</span>
            {PRESENCE_STATUS_OPTIONS.map(option => <button type="button" key={option.value} className={`nexora-presence-option ${currentPresenceStatus === option.value ? 'active' : ''}`} onClick={() => updatePresenceStatus(option.value)} title={option.description}>
              <i className={`nexora-presence-dot is-${option.value}`}/><span>{option.label}</span>{currentPresenceStatus === option.value && <Check size={14}/>}
            </button>)}
          </div>
          <button type="button" onClick={() => { setSelectedProfile({ ...profile, id: session.user.id, email: session.user.email }); setAccountMenuOpen(false) }}><Users size={16}/> My Profile</button>
          <button type="button" className={mainView === 'voice-settings' ? 'active' : ''} onClick={() => { setMainView('voice-settings'); setAccountMenuOpen(false); setSelectedProfile(null); setVoiceSettingsError('') }}><AudioLines size={16}/> Voice Settings</button>
          {['owner', 'admin', 'moderator'].includes(userRole) && <button type="button" className={mainView === 'admin' ? 'active' : ''} onClick={() => { setMainView('admin'); setActiveDm(null); setAccountMenuOpen(false) }}><ShieldCheck size={16}/> Admin Dashboard</button>}
          <button type="button" className="nexora-account-signout" onClick={() => { setAccountMenuOpen(false); signOut() }}><LogOut size={16}/> Sign Out</button>
        </div>}
        <div className="nexora-discord-user-bar">
          <button type="button" className="nexora-discord-user-identity" aria-expanded={accountMenuOpen} onClick={() => setAccountMenuOpen(open => !open)}>
            <span className="nexora-presence-avatar"><Avatar name={profile?.display_name} url={profile?.avatar_url} className="violet"/><i className={`nexora-presence-dot is-${currentPresenceStatus}`}/></span>
            <span><strong>{profile?.display_name || 'Nexora user'}</strong><small>{userTagLabel(profile?.user_tag)}</small></span>
          </button>
          <div className="nexora-discord-user-controls">
            {joinedVoiceChannelId && <>
              <button type="button" className={voiceMicMuted ? 'is-muted' : ''} disabled={voiceDeafened} title={voiceDeafened ? 'Undeafen before unmuting' : voiceMicMuted ? 'Unmute microphone' : 'Mute microphone'} aria-label={voiceDeafened ? 'Undeafen before unmuting' : voiceMicMuted ? 'Unmute microphone' : 'Mute microphone'} onClick={toggleVoiceMic}>{voiceMicMuted ? <MicOff size={18}/> : <Mic size={18}/>}</button>
              <button type="button" className={voiceDeafened ? 'is-deafened' : ''} title={voiceDeafened ? 'Undeafen' : 'Deafen'} aria-label={voiceDeafened ? 'Undeafen' : 'Deafen'} onClick={toggleVoiceDeafen}>{voiceDeafened ? <VolumeX size={18}/> : <Headphones size={18}/>}</button>
            </>}
            <button type="button" title="Voice Settings" aria-label="Voice Settings" onClick={() => { setMainView('voice-settings'); setAccountMenuOpen(false); setSelectedProfile(null); setVoiceSettingsError('') }}><Settings size={19}/></button>
          </div>
        </div>
      </div>
    </aside>
    <section className={`chat-panel ${mainView === 'voice-settings' ? 'nexora-chat-panel-voice-settings' : ''}`}>
      {mainView === 'discover' ? <NexoraSocialDiscovery
        supabase={supabase}
        userId={session.user.id}
        profile={profile}
        allMembers={allMembers}
        communitiesJoined={communities}
        friends={friends}
        friendRequests={friendRequests}
        blockedUserIds={blockedUsers.map(item => item.blocked_user_id)}
        onOpenProfile={openMemberProfilePreview}
        onSendFriendRequest={sendFriendRequest}
        onNotice={setNotice}
        onJoinedCommunity={community => {
          setCommunities(current => current.some(item => item.id === community.id) ? current : [...current, community])
          setActiveCommunityId(community.id)
          setHomeMode(false)
          setMainView('channels')
        }}
      /> : mainView === 'voice-settings' ? <>
        <header className="chat-header nexora-user-settings-header"><div className="channel-heading"><Settings size={20}/><strong>User Settings</strong><span className="header-separator"/><span className="channel-description">Personal preferences</span></div><button type="button" className="nexora-settings-close" aria-label="Close settings" title="Close settings" onClick={() => { setProfileEditorOpen(false); setBannerDraftFile(null); setBannerDraftUrl(''); setMainView(joinedVoiceChannelId ? 'voice-room' : 'channels') }}><X size={19}/></button></header>
        <div className="nexora-voice-settings-page">
          <aside className="nexora-voice-settings-nav nexora-user-settings-nav">
            <div className="nexora-voice-settings-brand"><span><Settings size={18}/></span><div><strong>USER SETTINGS</strong><small>Manage your Nexora experience</small></div></div>
            <div className="nexora-user-settings-group"><span>MY ACCOUNT</span>
              <button type="button" className={userSettingsTab === 'account' && !profileEditorOpen ? 'active' : ''} onClick={() => { setUserSettingsTab('account'); setProfileEditorOpen(false); setBannerDraftFile(null); setBannerDraftUrl('') }}><Users size={15}/> My Account</button>
              <button type="button" className={profileEditorOpen && userSettingsTab === 'account' ? 'active' : ''} onClick={openOwnProfileEditor}><Users size={15}/> Profiles</button>
              <button type="button" className={userSettingsTab === 'privacy' ? 'active' : ''} onClick={() => setUserSettingsTab('privacy')}><ShieldCheck size={15}/> Privacy &amp; Safety</button>
              <button type="button" className={userSettingsTab === 'security' ? 'active' : ''} onClick={() => setUserSettingsTab('security')}><ShieldAlert size={15}/> Security</button>
              <button type="button" className={userSettingsTab === 'premium' ? 'active' : ''} onClick={() => setUserSettingsTab('premium')}><Sparkles size={15}/> Nexora Plus</button>
              {platformFeatureFlags.nexora_elevate !== false && <button type="button" className={userSettingsTab === 'elevate' ? 'active' : ''} onClick={() => setUserSettingsTab('elevate')}><Zap size={15}/> Nexora Elevate</button>}
              <button type="button" disabled><ClipboardList size={15}/> Authorized Apps <small>Coming soon</small></button>
            </div>
            <div className="nexora-user-settings-group"><span>APP SETTINGS</span>
              <button type="button" className={userSettingsTab === 'notifications' ? 'active' : ''} onClick={() => setUserSettingsTab('notifications')}><Bell size={15}/> Notifications</button>
              <button type="button" disabled><MessageSquare size={15}/> Chat &amp; Messages <small>Coming soon</small></button>
              <button type="button" className={userSettingsTab === 'appearance' ? 'active' : ''} onClick={() => setUserSettingsTab('appearance')}><Sparkles size={15}/> Appearance</button>
              {isNexoraPlusMax && <button type="button" className={userSettingsTab === 'plus-max' ? 'active' : ''} onClick={() => setUserSettingsTab('plus-max')}><Crown size={15}/> Plus Max Dashboard</button>}
              {platformFeatureFlags.theme_marketplace !== false && <button type="button" className={userSettingsTab === 'marketplace' ? 'active' : ''} onClick={() => setUserSettingsTab('marketplace')}><Palette size={15}/> Theme Marketplace</button>}
              {platformFeatureFlags.cloud_media_gallery !== false && <button type="button" className={userSettingsTab === 'media-gallery' ? 'active' : ''} onClick={() => setUserSettingsTab('media-gallery')}><ImageIcon size={15}/> Cloud Media Gallery</button>}
              <button type="button" disabled><Settings size={15}/> Accessibility <small>Coming soon</small></button>
              <button type="button" className={userSettingsTab === 'voice' ? 'active' : ''} onClick={() => setUserSettingsTab('voice')}><Mic size={15}/> Voice &amp; Video</button>
              <button type="button" disabled><Zap size={15}/> Advanced <small>Coming soon</small></button>
            </div>
            <div className="nexora-user-settings-group"><span>HELP & SUPPORT</span><button type="button" className={userSettingsTab === 'support' ? 'active' : ''} onClick={() => setUserSettingsTab('support')}><LifeBuoy size={15}/> Support Center</button></div>
            <div className="nexora-voice-settings-nav-note">Voice settings are saved on this device.</div>
          </aside>
          {userSettingsTab === 'plus-max' ? (isNexoraPlusMax ? <PlusMaxDashboard
            onOpenThemeStudio={() => setUserSettingsTab('appearance')}
            onOpenMarketplace={() => setUserSettingsTab('marketplace')}
            onOpenMediaGallery={() => setUserSettingsTab('media-gallery')}
            onOpenProfile={() => { openOwnProfileEditor() }}
            onOpenServerSettings={() => { if (!activeCommunity) { setNotice('Select a community first to customize its server.'); return } openCommunitySettings() }}
            activeCommunityName={activeCommunity?.name || ''}
            canManageServer={Boolean(activeCommunity && (isCommunityOwnerOrGlobalOwner || userRole === 'admin' || canManageCommunityRoles || canViewAuditLog))}
          /> : <div className="nexora-ops-empty">The Plus Max Dashboard requires an active Plus Max membership.</div>) : userSettingsTab === 'support' ? <NexoraSupportCenter supabase={supabase} userId={session.user.id} userRole={userRole} onNotice={setNotice}/> : userSettingsTab === 'media-gallery' ? (platformFeatureFlags.cloud_media_gallery === false ? <div className="nexora-ops-empty">Cloud Media Gallery is temporarily unavailable.</div> : <PremiumMediaGallery supabase={supabase} userId={session.user.id} isNexoraPlus={isNexoraPlus} isNexoraPlusMax={isNexoraPlusMax}/>) : userSettingsTab === 'marketplace' ? (platformFeatureFlags.theme_marketplace === false ? <div className="nexora-ops-empty">Theme Marketplace is temporarily unavailable.</div> : <PremiumMarketplace isNexoraPlus={isNexoraPlus} isNexoraPlusMax={isNexoraPlusMax} appearanceSettings={appearanceSettings} updateAppearance={updateAppearance} onNotice={setNotice}/>) : userSettingsTab === 'appearance' ? <section className="nexora-voice-settings-content nexora-appearance-settings-content">
            <div className="nexora-voice-settings-heading"><span>APP SETTINGS</span><h1>Appearance</h1><p>Make Nexora feel like yours. Your choices are saved on this device.</p></div>
            <section className="nexora-audio-card nexora-appearance-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Sparkles size={19}/></span><div><h2>Choose a theme</h2><p>Switch the overall look of the Nexora desktop app.</p></div></div>
              <div className="nexora-theme-grid">
                {[
                  { id: 'dark', name: 'Dark', detail: 'The classic Nexora look', swatches: ['#171824', '#222333', '#8b7cff'] },
                  { id: 'midnight', name: 'Midnight Blue', detail: 'Deep blue surfaces', swatches: ['#101827', '#17243a', '#69a9ff'] },
                  { id: 'amoled', name: 'AMOLED', detail: 'Near-black backgrounds', swatches: ['#050506', '#111114', '#a78bfa'] },
                  { id: 'lavender', name: 'Lavender', detail: 'A purple-inspired look', swatches: ['#211b30', '#302542', '#c4a7ff'] }
                ].map(theme => <button type="button" key={theme.id} className={appearanceSettings.theme === theme.id ? 'nexora-theme-option is-selected' : 'nexora-theme-option'} onClick={() => updateAppearance('theme', theme.id)} aria-pressed={appearanceSettings.theme === theme.id}>
                  <span className="nexora-theme-swatch-row">{theme.swatches.map(color => <i key={color} style={{ background: color }}/>)}</span><strong>{theme.name}</strong><small>{theme.detail}</small>{appearanceSettings.theme === theme.id && <span className="nexora-theme-selected"><Check size={13}/> Selected</span>}
                </button>)}
              </div>
            </section>
            <section className="nexora-audio-card nexora-appearance-card nexora-appearance-premium-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Crown size={19}/></span><div><h2>Custom appearance <span className="nexora-appearance-plusmax-tag">PLUS MAX</span></h2><p>Fine-tune Nexora with your own accent and app background colors.</p></div></div>
              {isNexoraPlusMax ? <>
                <div className="nexora-appearance-custom-grid">
                  <label><span>ACCENT COLOR</span><div className="nexora-appearance-color-control"><input type="color" value={appearanceSettings.accent} onChange={event => updateAppearance('accent', event.target.value)}/><code>{appearanceSettings.accent.toUpperCase()}</code></div><small>Used for selected settings and theme highlights.</small></label>
                  <label><span>APP BACKGROUND</span><div className="nexora-appearance-color-control"><input type="color" value={appearanceSettings.background} onChange={event => updateAppearance('background', event.target.value)}/><code>{appearanceSettings.background.toUpperCase()}</code></div><small>Choose the base background for your app.</small></label>
                </div>
                <button type="button" className={appearanceSettings.theme === 'custom' ? 'nexora-appearance-apply is-active' : 'nexora-appearance-apply'} onClick={() => updateAppearance('theme', 'custom')}>{appearanceSettings.theme === 'custom' ? 'Custom appearance active' : 'Apply custom appearance'}</button>
              </> : <div className="nexora-appearance-locked"><div><strong>Unlock your own Nexora look</strong><p>Custom accent colors and background colors are exclusive to Nexora Plus Max.</p></div><span><Lock size={15}/> Plus Max required</span></div>}
            </section>
            {isNexoraPlusMax && <PlusMaxThemeStudio key={session.user.id} userId={session.user.id} appearanceSettings={appearanceSettings} updateAppearance={updateAppearance} onNotice={setNotice}/>}
            <div className="nexora-appearance-footer"><button type="button" onClick={() => setAppearanceSettings({ theme: 'dark', accent: '#8b7cff', background: '#171824' })}> <RefreshCw size={14}/> Reset appearance</button><span>Theme preferences stay on this device.</span></div>
          </section> : userSettingsTab === 'premium' ? <section className="nexora-voice-settings-content nexora-plus-settings-content nexora-membership-center">
            <div className="nexora-voice-settings-heading"><span>MEMBERSHIP CENTER</span><h1>Your Nexora membership</h1><p>Manage your plan, explore Plus and Plus Max benefits, and review membership activity. Checkout is not connected yet.</p></div>
            <section className="nexora-account-card nexora-plus-current-card">
              <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">CURRENT PLAN</span><h2>{(membershipCoreEntitlements?.plan_key || (premiumMembershipActive ? premiumMembership.plan : 'free')) === 'plus_max' ? 'Nexora Plus Max' : (membershipCoreEntitlements?.plan_key || (premiumMembershipActive ? premiumMembership.plan : 'free')) === 'plus' ? 'Nexora Plus' : 'Nexora Free'}</h2><p>{membershipCoreLoading ? 'Refreshing your membership details…' : premiumMembershipActive ? 'Your account currently has premium membership access.' : 'Your account has access to Nexora’s essential features.'}</p></div><span className={premiumMembershipActive ? 'nexora-plus-status active' : 'nexora-plus-status'}>{premiumMembershipActive ? 'ACTIVE' : 'FREE'}</span></div>
              <div className="nexora-plus-membership-meta"><span>Account: <strong>{session?.user?.email || 'Signed in'}</strong></span><span>Entitlements: <strong>{(membershipCoreEntitlements?.feature_keys || []).length || (membershipCoreEntitlements?.plan_key === 'free' ? 'Core' : 'Loading')}</strong></span>{premiumMembership?.expires_at && <span>Access until: <strong>{new Date(premiumMembership.expires_at).toLocaleDateString()}</strong></span>}</div>
            </section>
            {membershipCoreTrial?.status === 'trialing' && <section className="nexora-membership-trial-card"><div><span>PLUS TRIAL</span><h2>Your trial is active</h2><p>Trial access ends {new Date(membershipCoreTrial.ends_at).toLocaleString()}.</p></div><span className="nexora-plus-status active">TRIALING</span></section>}
            {membershipCoreTrial && membershipCoreTrial.status !== 'trialing' && <section className="nexora-membership-trial-card is-muted"><div><span>PLUS TRIAL HISTORY</span><h2>{membershipCoreTrial.status === 'converted' ? 'Trial converted' : membershipCoreTrial.status === 'expired' ? 'Trial ended' : 'Trial canceled'}</h2><p>Trial record: {membershipCoreTrial.status}. A trial cannot be restarted from this screen.</p></div></section>}
            {!membershipCoreTrial && membershipTrialEligible && <section className="nexora-membership-trial-card"><div><span>7-DAY PLUS TRIAL</span><h2>You may be eligible</h2><p>Your account passes the current eligibility check. The trial can only begin through a future checkout that clearly explains billing and obtains your consent.</p></div><span className="nexora-plus-status">NOT STARTED</span></section>}
            <section className="nexora-membership-plans-section"><div className="nexora-membership-section-heading"><div><span>COMPARE MEMBERSHIPS</span><h2>Choose your Nexora experience</h2><p>Messaging, communities, voice and account safety stay available on Free.</p></div><div className="nexora-membership-interval"><button type="button" className={membershipBillingInterval === 'monthly' ? 'active' : ''} onClick={() => setMembershipBillingInterval('monthly')}>Monthly</button><button type="button" className={membershipBillingInterval === 'yearly' ? 'active' : ''} onClick={() => setMembershipBillingInterval('yearly')}>Yearly</button></div></div>
              <div className="nexora-plus-plan-grid nexora-membership-plan-grid">
                <article className={(membershipCoreEntitlements?.plan_key || 'free') === 'free' ? 'nexora-plus-plan is-current' : 'nexora-plus-plan'}><div className="nexora-plus-plan-top"><span className="nexora-plus-plan-icon"><Users size={19}/></span><span className="nexora-plus-plan-label">ESSENTIALS</span></div><h2>Nexora Free</h2><p className="nexora-plus-plan-subtitle">Everything needed to stay connected.</p><div className="nexora-membership-price">Free</div><ul><li>Messages and direct messages</li><li>Communities, voice and Stage</li><li>Standard profile and uploads</li><li>Privacy, blocking and safety tools</li></ul><span className="nexora-plus-plan-foot">Core communication and safety are never paywalled.</span></article>
                <article className={(membershipCoreEntitlements?.plan_key || (premiumMembershipActive ? premiumMembership.plan : 'free')) === 'plus' ? 'nexora-plus-plan is-current' : 'nexora-plus-plan'}><div className="nexora-plus-plan-top"><span className="nexora-plus-plan-icon"><Sparkles size={19}/></span><span className="nexora-plus-plan-label">PERSONALIZATION</span></div><h2>Nexora Plus</h2><p className="nexora-plus-plan-subtitle">Make Nexora feel like yours.</p><div className="nexora-membership-price">{getMembershipPriceLabel('plus')}</div><ul><li>Profile layouts, animated avatars and cosmetics</li><li>Custom themes, sounds and profile music</li><li>Dashboard widgets and interface effects</li><li>Larger uploads and cloud media gallery</li><li>Personal analytics and seasonal collectibles</li></ul><span className="nexora-plus-plan-foot">{membershipPrices.some(item => item.plan_key === 'plus' && item.billing_interval === membershipBillingInterval && item.provider_price_id) ? 'Stripe test price configured for this interval.' : 'No active test price configured for this interval.'}</span><button type="button" className="nexora-membership-plan-action" onClick={() => startMembershipCheckout('plus')} disabled={membershipCoreLoading || membershipCheckoutBusy !== '' || !membershipPrices.some(item => item.plan_key === 'plus' && item.billing_interval === membershipBillingInterval && item.provider_price_id && Number(item.amount_minor) > 0) || hasCurrentBillingSubscription || membershipCoreEntitlements?.membership_source === 'admin'}>{membershipCheckoutBusy === 'plus' ? 'Opening checkout…' : hasCurrentBillingSubscription ? 'Manage subscription below' : (membershipCoreEntitlements?.plan_key || 'free') === 'plus' ? 'Current plan' : 'Continue with Plus'}</button></article>
                <article className={(membershipCoreEntitlements?.plan_key || (premiumMembershipActive ? premiumMembership.plan : 'free')) === 'plus_max' ? 'nexora-plus-plan max is-current' : 'nexora-plus-plan max'}><div className="nexora-plus-plan-top"><span className="nexora-plus-plan-icon"><Crown size={19}/></span><span className="nexora-plus-plan-label">FULL PREMIUM ECOSYSTEM</span></div><h2>Nexora Plus Max</h2><p className="nexora-plus-plan-subtitle">Everything in Plus, plus advanced creation tools.</p><div className="nexora-membership-price">{getMembershipPriceLabel('plus_max')}</div><ul><li>Advanced theme and widget builders</li><li>Max dashboard and workspace profiles</li><li>Advanced profile effects and collectibles</li><li>Creator tools and stream customization</li><li>Expanded storage and advanced media gallery</li><li>Premium integrations and early access</li></ul><span className="nexora-plus-plan-foot">{membershipPrices.some(item => item.plan_key === 'plus_max' && item.billing_interval === membershipBillingInterval && item.provider_price_id) ? 'Stripe test price configured for this interval.' : 'No active test price configured for this interval.'}</span><button type="button" className="nexora-membership-plan-action max" onClick={() => startMembershipCheckout('plus_max')} disabled={membershipCoreLoading || membershipCheckoutBusy !== '' || !membershipPrices.some(item => item.plan_key === 'plus_max' && item.billing_interval === membershipBillingInterval && item.provider_price_id && Number(item.amount_minor) > 0) || hasCurrentBillingSubscription || membershipCoreEntitlements?.membership_source === 'admin'}>{membershipCheckoutBusy === 'plus_max' ? 'Opening checkout…' : hasCurrentBillingSubscription ? 'Manage subscription below' : (membershipCoreEntitlements?.plan_key || 'free') === 'plus_max' ? 'Current plan' : 'Continue with Plus Max'}</button></article>
              </div>
              <p className="nexora-membership-pricing-note">{membershipCoreLoading ? 'Loading available prices…' : membershipPrices.length ? 'Displayed prices come from Nexora’s active Stripe test catalog. Checkout is test-mode only.' : 'No active prices are configured. Checkout remains disabled until test prices are approved and added.'}</p>
            </section>
            <section className="nexora-account-card nexora-membership-billing-card"><div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">BILLING &amp; SUBSCRIPTIONS</span><h2>Billing settings</h2><p>{activeStripeSubscription ? 'Your Stripe subscription is linked. Manage renewal and cancellation in the secure Stripe Billing Portal.' : 'A Stripe Billing Portal link appears here after your first successful test checkout.'}</p></div><span className={activeStripeSubscription ? 'nexora-plus-status active' : 'nexora-plus-status'}>{activeStripeSubscription ? activeStripeSubscription.status.replaceAll('_', ' ').toUpperCase() : 'NOT LINKED'}</span></div><div className="nexora-membership-billing-placeholder"><div><strong>Stripe billing portal</strong><small>{activeStripeSubscription ? 'Manage payment method, invoices and subscription cancellation with Stripe.' : 'No active Stripe subscription is connected to this account.'}</small></div><div className="nexora-membership-billing-actions"><button type="button" onClick={openMembershipBillingPortal} disabled={!activeStripeSubscription || membershipPortalBusy}>{membershipPortalBusy ? 'Opening…' : 'Manage subscription'}</button><button type="button" onClick={refreshMembershipStatus} disabled={membershipRefreshBusy}>{membershipRefreshBusy ? 'Refreshing…' : 'Refresh status'}</button></div></div></section>
            <section className="nexora-account-card nexora-membership-history-card"><div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">SUBSCRIPTION HISTORY</span><h2>Recent billing activity</h2><p>Subscription records are synchronized from verified Stripe webhook events.</p></div><span className="nexora-plus-status">{membershipSubscriptions.length} RECORDS</span></div>{membershipCoreLoading ? <p className="nexora-plus-muted">Loading subscription history…</p> : membershipSubscriptions.length ? <div className="nexora-membership-history-list">{membershipSubscriptions.map(item => <div className="nexora-membership-history-row" key={item.id}><div><strong>{item.plan_key === 'plus_max' ? 'Nexora Plus Max' : 'Nexora Plus'} · {item.billing_interval}</strong><small>Created {new Date(item.created_at).toLocaleString()}</small></div><span>{item.status.replaceAll('_', ' ')}</span></div>)}</div> : <p className="nexora-plus-muted">No subscription records yet. Staff-granted memberships are shown in your current plan above.</p>}</section>
            <section className="nexora-account-card nexora-membership-history-card"><div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">MEMBERSHIP ACTIVITY</span><h2>Account history</h2><p>Recent membership changes recorded by Nexora.</p></div></div>{membershipCoreLoading ? <p className="nexora-plus-muted">Loading activity…</p> : membershipAudit.length ? <div className="nexora-membership-history-list">{membershipAudit.map(item => <div className="nexora-membership-history-row" key={item.id}><div><strong>{item.event_type.replaceAll('_', ' ')}</strong><small>{item.source || 'system'} · {new Date(item.created_at).toLocaleString()}</small></div><span>{item.plan_key === 'plus_max' ? 'Plus Max' : item.plan_key === 'plus' ? 'Plus' : 'Free'}</span></div>)}</div> : <p className="nexora-plus-muted">No membership activity has been recorded yet.</p>}</section>
            {['owner', 'admin'].includes(userRole) && <section className="nexora-account-card nexora-plus-admin-card"><div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">STAFF CONTROLS</span><h2>Manage memberships</h2><p>Grant or revoke either plan. Only Nexora Owner and Admin accounts can use these controls.</p></div></div><div className="nexora-plus-admin-form"><label>MEMBER<select value={premiumTargetUserId} onChange={event => setPremiumTargetUserId(event.target.value)}><option value="">Choose a member</option>{allMembers.map(member => <option key={member.id} value={member.id}>{member.display_name || 'Nexora member'} · {userTagLabel(member.user_tag)}</option>)}</select></label><label>PLAN<select value={premiumSelectedPlan} onChange={event => setPremiumSelectedPlan(event.target.value)}><option value="plus">Nexora Plus</option><option value="plus_max">Nexora Plus Max</option></select></label><div className="nexora-plus-admin-actions"><button type="button" onClick={() => managePremiumMembership(true)} disabled={!premiumTargetUserId || premiumMembershipBusy}>{premiumMembershipBusy ? 'Saving…' : 'Grant membership'}</button><button type="button" className="danger" onClick={() => managePremiumMembership(false)} disabled={!premiumTargetUserId || premiumMembershipBusy}>Revoke membership</button></div></div><div className="nexora-plus-admin-list"><div className="nexora-plus-admin-list-heading"><strong>Membership records</strong><span>{premiumMemberships.length}</span></div>{premiumMembershipLoading ? <p className="nexora-plus-muted">Loading records…</p> : premiumMemberships.length ? premiumMemberships.map(item => { const member = allMembers.find(entry => entry.id === item.user_id); return <div className="nexora-plus-admin-row" key={item.user_id}><div><strong>{member?.display_name || 'Nexora member'}</strong><small>{userTagLabel(member?.user_tag)} · {item.plan === 'plus_max' ? 'Plus Max' : 'Plus'}</small></div><span className={item.status === 'active' ? 'active' : 'revoked'}>{item.status}</span></div> }) : <p className="nexora-plus-muted">No membership records yet.</p>}</div></section>}
            <p className="nexora-plus-footer">Checkout uses Stripe test mode only when an approved test price is configured. No live payments are enabled. Trial activation and automatic conversion remain separate and disabled.</p>
          </section> : userSettingsTab === 'elevate' ? <section className="nexora-voice-settings-content nexora-elevate-user-settings">
            <div className="nexora-voice-settings-heading"><span>SERVER SUPPORT</span><h1>Nexora Elevate</h1><p>Manage your server boosts, see where they're assigned, and check when each boost can be transferred again.</p></div>
            <section className="nexora-account-card nexora-elevate-account-card">
              <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">YOUR BOOST INVENTORY</span><h2>{myElevateBoosts.length} active boosts</h2><p>{isNexoraPlusMax ? 'Your Plus Max membership includes 2 subscription boosts.' : 'Plus Max includes 2 boosts while the membership is active.'}</p></div><span className={isNexoraPlusMax ? 'nexora-plus-status active' : 'nexora-plus-status'}>{isNexoraPlusMax ? 'PLUS MAX' : 'ELEVATE'}</span></div>
              <div className="nexora-elevate-settings-stats">
                <div><strong>{myElevateBoosts.filter(boost => boost.source === 'plus_max').length}</strong><span>Plus Max</span></div>
                <div><strong>{myElevateBoosts.filter(boost => boost.source === 'purchased').length}</strong><span>Purchased</span></div>
                <div><strong>{myElevateBoosts.filter(boost => boost.source === 'admin').length}</strong><span>Admin grants</span></div>
                <div><strong>{myElevateBoosts.filter(boost => Boolean(boost.community_id)).length}</strong><span>Assigned</span></div>
              </div>
            </section>
            <section className="nexora-elevate-section nexora-elevate-settings-transfer">
              <div className="nexora-elevate-section-heading"><div><span>TRANSFER DESTINATION</span><h2>Choose a server</h2></div><small>Only servers you've joined</small></div>
              <select aria-label="Choose a server to transfer boosts to" value={elevateTransferDestinationId || activeCommunityId || communities[0]?.id || ''} onChange={event => setElevateTransferDestinationId(event.target.value)} disabled={!communities.length}>
                <option value="">Choose a server</option>
                {communities.map(community => <option key={community.id} value={community.id}>{community.name}</option>)}
              </select>
            </section>
            <section className="nexora-elevate-section">
              <div className="nexora-elevate-section-heading"><div><span>YOUR SERVER BOOSTS</span><h2>Boosted servers &amp; transfers</h2></div><small>{myElevateBoosts.length} total</small></div>
              {elevateLoading ? <p className="nexora-elevate-muted">Loading your boosts…</p> : myElevateBoosts.length ? <div className="nexora-elevate-boost-list">{myElevateBoosts.map(boost => {
                const assignedServer = communities.find(community => community.id === boost.community_id)
                const destinationId = elevateTransferDestinationId || activeCommunityId || communities[0]?.id || ''
                const cooldownUntil = boost.transfer_available_at ? new Date(boost.transfer_available_at).getTime() : 0
                const remainingMs = Math.max(0, cooldownUntil - Date.now())
                const cooldownActive = !['owner', 'admin'].includes(userRole) && Boolean(boost.community_id && remainingMs > 0)
                const daysLeft = Math.ceil(remainingMs / 86400000)
                const sourceLabel = boost.source === 'plus_max' ? 'Nexora Plus Max' : boost.source === 'purchased' ? 'Purchased boost' : 'Admin-granted boost'
                const sameServer = Boolean(boost.community_id && boost.community_id === destinationId)
                return <article className="nexora-elevate-boost-row nexora-elevate-settings-boost-row" key={boost.id}>
                  <div className="nexora-elevate-boost-icon"><Zap size={18}/></div>
                  <div className="nexora-elevate-boost-info"><strong>{sourceLabel}</strong><small>{assignedServer ? `Currently boosting ${assignedServer.name}` : 'Not assigned to a server'}</small></div>
                  <div className="nexora-elevate-transfer-status">{cooldownActive ? <><strong>{daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</strong><small>Transfer available {new Date(cooldownUntil).toLocaleString()}</small></> : <><strong>{sameServer ? 'Already boosting this server' : 'Ready to transfer'}</strong><small>{['owner', 'admin'].includes(userRole) ? 'Admin transfer cooldown exemption' : 'No active transfer cooldown'}</small></>}</div>
                  <button type="button" className="nexora-elevate-action" disabled={elevateLoading || cooldownActive || !destinationId || sameServer} onClick={() => transferElevateBoost(boost.id, destinationId)}>{elevateLoading ? 'Working…' : boost.community_id ? 'Transfer boost' : 'Boost server'}</button>
                </article>
              })}</div> : <p className="nexora-elevate-muted">{premiumMembershipActive && premiumMembership.plan === 'plus_max' ? 'Your 2 Plus Max boosts are being synchronized. Refresh this page in a moment if they do not appear.' : 'You do not have any active boosts yet. Nexora Plus Max includes 2 boosts while your membership is active.'}</p>}
            </section>
            <section className="nexora-elevate-purchase-card"><div><span>MORE SERVER SUPPORT</span><h2>Get additional boosts</h2><p>Purchased boosts are separate from Plus Max benefits and remain independent of your subscription. Checkout will be connected when payments are enabled.</p></div><button type="button" disabled title="Payment checkout is not connected yet">Purchases coming soon</button></section>
          </section> : userSettingsTab === 'security' ? <section className="nexora-voice-settings-content nexora-account-settings-content">
            <div className="nexora-voice-settings-heading"><span>MY ACCOUNT</span><h1>Security &amp; Sessions</h1><p>Review this sign-in and control access to your Nexora account.</p></div>
            <section className="nexora-account-card nexora-security-card">
              <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">CURRENT SESSION</span><h2>This device</h2><p>You are currently signed in as {session?.user?.email || 'your Nexora account'}.</p></div><span className="nexora-security-session-status"><i/> Active</span></div>
              <div className="nexora-account-detail-list">
                <div className="nexora-account-detail"><span>SESSION STATUS</span><strong>Active on this device</strong><small>This is the session currently being used by Nexora.</small></div>
                <div className="nexora-account-detail"><span>ACCOUNT LAST SIGN-IN</span><strong>{session?.user?.last_sign_in_at ? new Date(session.user.last_sign_in_at).toLocaleString() : 'Not available'}</strong><small>Supabase account sign-in timestamp.</small></div>
                <div className="nexora-account-detail"><span>SESSION EXPIRATION</span><strong>{session?.expires_at ? new Date(session.expires_at * 1000).toLocaleString() : 'Managed automatically'}</strong><small>The session may refresh automatically while you remain signed in.</small></div>
              </div>
            </section>
            <section className="nexora-account-card nexora-security-card">
              <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">SESSION MANAGEMENT</span><h2>Manage other devices</h2><p>Revoke Nexora sign-ins on devices you are no longer using.</p></div></div>
              <div className="nexora-security-session-action">
                <div><strong>Sign out other devices</strong><small>Keep this device signed in and end your other active Nexora sessions.</small></div>
                <button type="button" className="nexora-security-submit" onClick={signOutOtherSessions} disabled={securitySessionBusy}>{securitySessionBusy ? 'Working…' : 'Sign Out Other Devices'}</button>
              </div>
              <div className="nexora-security-session-action is-danger">
                <div><strong>Sign out everywhere</strong><small>End all Nexora sessions, including the session on this device.</small></div>
                <button type="button" className="nexora-security-submit" onClick={signOutEverywhere} disabled={securitySessionBusy}>{securitySessionBusy ? 'Working…' : 'Sign Out All Devices'}</button>
              </div>
              <p className="nexora-security-session-note">For security, this app can show the current session but cannot retrieve a full device-by-device session list from the public Supabase client. The sign-out controls revoke sessions directly through Supabase authentication.</p>
            </section>
          </section> : userSettingsTab === 'notifications' ? <section className="nexora-voice-settings-content nexora-notifications-settings-content">
            <div className="nexora-voice-settings-heading"><span>APP SETTINGS</span><h1>Notifications</h1><p>Choose when Nexora alerts you about new messages.</p></div>
            <section className="nexora-audio-card nexora-notification-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Bell size={19}/></span><div><h2>Windows Desktop Notifications</h2><p>Show a Windows system notification when Nexora is minimized or in the background.</p></div></div>
              <div className="nexora-notification-permission-row"><div><strong>{typeof window !== 'undefined' && window.nexoraDesktop?.showNotification ? 'Windows notification access' : 'Browser permission'}</strong><small>{notificationPermission === 'granted' ? (typeof window !== 'undefined' && window.nexoraDesktop?.showNotification ? 'Windows notifications ready' : 'Permission granted') : notificationPermission === 'denied' ? 'Blocked by browser settings' : notificationPermission === 'unsupported' ? 'Not supported in this environment' : 'Permission not requested yet'}</small></div><button type="button" onClick={enableDesktopNotifications} disabled={notificationPermission === 'unsupported' || (notificationPermission === 'granted' && !(typeof window !== 'undefined' && window.nexoraDesktop?.showNotification))}>{typeof window !== 'undefined' && window.nexoraDesktop?.showNotification ? 'Send test notification' : notificationPermission === 'granted' ? 'Enabled' : notificationPermission === 'denied' ? 'Permission blocked' : 'Enable notifications'}</button></div>
              <label className="nexora-notification-toggle"><span><strong>Desktop message notifications</strong><small>Display a Windows notification when a new message arrives while Nexora is not focused.</small></span><input type="checkbox" checked={notificationSettings.desktopNotifications} onChange={event => updateNotificationSetting('desktopNotifications', event.target.checked)} disabled={notificationPermission !== 'granted'}/><i/></label>
            </section>
            <section className="nexora-audio-card nexora-notification-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Volume2 size={19}/></span><div><h2>Message Sounds</h2><p>Play a short sound when a new message needs your attention.</p></div></div>
              <label className="nexora-notification-toggle"><span><strong>Play message sounds</strong><small>Play a sound when a new message arrives outside the conversation you're viewing.</small></span><input type="checkbox" checked={notificationSettings.messageSounds} onChange={event => updateNotificationSetting('messageSounds', event.target.checked)}/><i/></label>
              <div className="nexora-notification-test-row"><span>Preview the notification sound.</span><button type="button" onClick={playMessageNotificationSound}><Volume2 size={15}/> Test sound</button></div>
            </section>
            <section className="nexora-audio-card nexora-notification-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><MessageSquare size={19}/></span><div><h2>Notify Me About</h2><p>Choose which kinds of messages can trigger alerts.</p></div></div>
              <label className="nexora-notification-toggle"><span><strong>Direct messages</strong><small>Alerts for messages from your friends and conversations.</small></span><input type="checkbox" checked={notificationSettings.directMessages} onChange={event => updateNotificationSetting('directMessages', event.target.checked)}/><i/></label>
              <label className="nexora-notification-toggle"><span><strong>Server messages</strong><small>Alerts for messages in community text channels.</small></span><input type="checkbox" checked={notificationSettings.serverMessages} onChange={event => updateNotificationSetting('serverMessages', event.target.checked)}/><i/></label>
              <label className="nexora-notification-toggle"><span><strong>@Mentions</strong><small>Get a separate alert when someone writes @ followed by your display name.</small></span><input type="checkbox" checked={notificationSettings.mentions} onChange={event => updateNotificationSetting('mentions', event.target.checked)}/><i/></label>
              <label className="nexora-notification-toggle"><span><strong>Friend requests</strong><small>Get an alert when someone sends you a friend request.</small></span><input type="checkbox" checked={notificationSettings.friendRequests} onChange={event => updateNotificationSetting('friendRequests', event.target.checked)}/><i/></label>
            </section>
            <div className="nexora-notification-settings-footer">Notification preferences are saved on this device. Windows alerts appear when Nexora is minimized or not focused. Click a direct-message alert to open that conversation, a mention alert to open its channel, or a friend-request alert to open Friends. Do Not Disturb suppresses alerts and sounds.</div>
          </section> : userSettingsTab === 'privacy' ? <section className="nexora-voice-settings-content nexora-privacy-settings-content">
            <div className="nexora-voice-settings-heading"><span>MY ACCOUNT</span><h1>Privacy &amp; Safety</h1><p>Manage who you have blocked on Nexora. Blocked members cannot send you friend requests or direct messages.</p></div>
            <section className="nexora-audio-card nexora-privacy-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><ShieldCheck size={19}/></span><div><h2>Who can contact you?</h2><p>Choose who can send you friend requests and start new direct conversations.</p></div></div>
              <div className="nexora-privacy-preference">
                <label htmlFor="nexora-friend-request-policy"><strong>Friend requests</strong><small>Control who can add you as a friend.</small></label>
                <select id="nexora-friend-request-policy" value={privacySettings.friend_request_policy} disabled={privacySettingsSaving} onChange={event => savePrivacySettings({ ...privacySettings, friend_request_policy: event.target.value })}>
                  <option value="everyone">Everyone</option>
                  <option value="nobody">Nobody</option>
                </select>
              </div>
              <div className="nexora-privacy-preference">
                <label htmlFor="nexora-dm-policy"><strong>New direct messages</strong><small>Control who can start a new direct conversation with you.</small></label>
                <select id="nexora-dm-policy" value={privacySettings.dm_policy} disabled={privacySettingsSaving} onChange={event => savePrivacySettings({ ...privacySettings, dm_policy: event.target.value })}>
                  <option value="everyone">Everyone</option>
                  <option value="friends">Friends only</option>
                  <option value="nobody">Nobody</option>
                </select>
              </div>
              <div className="nexora-privacy-save-note">{privacySettingsSaving ? 'Saving your preferences…' : 'Changes are saved automatically and enforced by the database.'}</div>
            </section>
            <section className="nexora-audio-card nexora-privacy-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><ShieldCheck size={19}/></span><div><h2>Block a member</h2><p>Blocking removes your friendship and existing direct conversation with that member.</p></div></div>
              <div className="nexora-privacy-add-row">
                <select value={blockTargetId} onChange={event => setBlockTargetId(event.target.value)}>
                  <option value="">Choose a member…</option>
                  {allMembers.filter(member => member.id !== session?.user?.id && !blockedUsers.some(item => item.blocked_user_id === member.id)).map(member => <option key={member.id} value={member.id}>{member.display_name || 'Nexora member'}{member.user_tag ? ` #${member.user_tag}` : ''}</option>)}
                </select>
                <button type="button" disabled={!blockTargetId} onClick={() => blockUser(blockTargetId)}><ShieldCheck size={15}/> Block member</button>
              </div>
              <div className="nexora-privacy-blocked-heading"><strong>Blocked members</strong><span>{blockedUsers.length}</span></div>
              {blockedUsers.length === 0 ? <div className="nexora-privacy-empty">You haven't blocked anyone.</div> : <div className="nexora-privacy-blocked-list">
                {blockedUsers.map(item => {
                  const member = allMembers.find(person => person.id === item.blocked_user_id)
                  return <div className="nexora-privacy-blocked-user" key={item.id}><div><strong>{member?.display_name || 'Nexora member'}</strong><small>{member?.user_tag ? `#${member.user_tag}` : 'Blocked account'}</small></div><button type="button" onClick={() => unblockUser(item.blocked_user_id)}>Unblock</button></div>
                })}
              </div>}
            </section>
            <div className="nexora-notification-settings-footer">Blocking is enforced by the database for friend requests, new direct conversations, and direct messages. Unblocking does not automatically restore deleted friendships or conversations.</div>
          </section> : userSettingsTab === 'account' ? <section className="nexora-voice-settings-content nexora-account-settings-content">
            {profileEditorOpen ? <form className="nexora-editor-card nexora-settings-profile-editor" onSubmit={saveProfile}>
              <div className="nexora-settings-editor-top"><div className="nexora-editor-heading"><span>MY ACCOUNT</span><h2>Edit Profile</h2><p>Customize how your profile appears to other Nexora members.</p></div><button type="button" className="nexora-settings-editor-back" onClick={() => { setProfileEditorOpen(false); setBannerDraftFile(null); setBannerDraftUrl('') }}>Back to account</button></div>
              <div className="nexora-settings-editor-preview">
                <Avatar name={editDisplayName || profile?.display_name || 'Nexora user'} url={profile?.avatar_url} className="nexora-account-avatar" decoration={platformFeatureFlags.premium_cosmetics === false ? 'none' : editAvatarDecoration}/>
                <div><strong>{editDisplayName || 'Your display name'}</strong><span>{userTagLabel(profile?.user_tag)}</span><small>Profile preview</small></div>
              </div>
              {platformFeatureFlags.premium_cosmetics !== false ? <>
              <section className="nexora-decoration-picker">
                <div className="nexora-decoration-picker-heading"><div><strong>Avatar decorations</strong><small>Choose a frame and preview it on your profile picture.</small></div><span>{isNexoraPlusMax ? 'PLUS MAX' : isNexoraPlus ? 'PLUS' : 'FREE'}</span></div>
                <div className="nexora-decoration-options">
                  <button type="button" className={editAvatarDecoration === 'none' ? 'selected' : ''} onClick={() => setEditAvatarDecoration('none')}><Avatar name="N" className="nexora-decoration-option-avatar"/><strong>None</strong><small>Default</small></button>
                  <button type="button" className={editAvatarDecoration === 'classic' ? 'selected' : ''} onClick={() => setEditAvatarDecoration('classic')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="classic"/><strong>Classic Ring</strong><small>Free</small></button>
                  <button type="button" className={editAvatarDecoration === 'pulse' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditAvatarDecoration('pulse')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="pulse"/><strong>Violet Pulse</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editAvatarDecoration === 'aurora' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditAvatarDecoration('aurora')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="aurora"/><strong>Aurora</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editAvatarDecoration === 'prism' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditAvatarDecoration('prism')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="prism"/><strong>Prism</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editAvatarDecoration === 'comet' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditAvatarDecoration('comet')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="comet"/><strong>Comet Trail</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editAvatarDecoration === 'gilded' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditAvatarDecoration('gilded')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="gilded"/><strong>Gilded Halo</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editAvatarDecoration === 'spectral' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditAvatarDecoration('spectral')}><Avatar name="N" className="nexora-decoration-option-avatar" decoration="spectral"/><strong>Spectral</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                </div>
              </section>
              <section className="nexora-decoration-picker nexora-profile-effects-picker">
                <div className="nexora-decoration-picker-heading"><div><strong>Custom profile effects</strong><small>Add a subtle animated effect around your profile card.</small></div><span>{isNexoraPlusMax ? 'PLUS MAX' : isNexoraPlus ? 'PLUS' : 'FREE'}</span></div>
                <div className="nexora-effect-options">
                  <button type="button" className={editProfileEffect === 'none' ? 'selected' : ''} onClick={() => setEditProfileEffect('none')}><span className="nexora-effect-swatch effect-none"/><strong>None</strong><small>Free</small></button>
                  <button type="button" className={editProfileEffect === 'shimmer' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileEffect('shimmer')}><span className="nexora-effect-swatch effect-shimmer"/><strong>Shimmer</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileEffect === 'orbit' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileEffect('orbit')}><span className="nexora-effect-swatch effect-orbit"/><strong>Orbit</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileEffect === 'nova' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileEffect('nova')}><span className="nexora-effect-swatch effect-nova"/><strong>Nova</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileEffect === 'galaxy' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileEffect('galaxy')}><span className="nexora-effect-swatch effect-galaxy"/><strong>Galaxy</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileEffect === 'pulse' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileEffect('pulse')}><span className="nexora-effect-swatch effect-pulse"/><strong>Pulse</strong><small>Plus</small></button>
                  <button type="button" className={editProfileEffect === 'frost' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileEffect('frost')}><span className="nexora-effect-swatch effect-frost"/><strong>Frost</strong><small>Plus</small></button>
                  <button type="button" className={editProfileEffect === 'ember' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileEffect('ember')}><span className="nexora-effect-swatch effect-ember"/><strong>Ember</strong><small>Plus Max</small></button>
                  <button type="button" className={editProfileEffect === 'starlight' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileEffect('starlight')}><span className="nexora-effect-swatch effect-starlight"/><strong>Starlight</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileEffect === 'aurora' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileEffect('aurora')}><span className="nexora-effect-swatch effect-aurora"/><strong>Aurora Wave</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileEffect === 'glitch' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileEffect('glitch')}><span className="nexora-effect-swatch effect-glitch"/><strong>Chromatic</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                </div>
              </section>
              <section className="nexora-profile-background-picker">
                 <div className="nexora-decoration-picker-heading"><div><strong>Animated profile backgrounds</strong><small>Exclusive animated backdrops for Nexora Plus Max members.</small></div><span>{isNexoraPlusMax ? 'PLUS MAX' : 'LOCKED'}</span></div>
                 <div className="nexora-profile-background-options">
                   <button type="button" className={editProfileBackground === 'none' ? 'selected' : ''} onClick={() => setEditProfileBackground('none')}><span className="nexora-background-swatch background-none"/><strong>None</strong><small>Free</small></button>
                   <button type="button" className={editProfileBackground === 'aurora' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileBackground('aurora')}><span className="nexora-background-swatch background-aurora"/><strong>Aurora Flow</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                   <button type="button" className={editProfileBackground === 'nebula' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileBackground('nebula')}><span className="nexora-background-swatch background-nebula"/><strong>Nebula Drift</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                   <button type="button" className={editProfileBackground === 'tide' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileBackground('tide')}><span className="nexora-background-swatch background-tide"/><strong>Liquid Tide</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                 </div>
               </section>
               <section className="nexora-profile-theme-picker">
                <div className="nexora-decoration-picker-heading"><div><strong>Profile themes</strong><small>Choose the look shown on your Nexora profile.</small></div><span>{isNexoraPlusMax ? 'PLUS MAX' : isNexoraPlus ? 'PLUS' : 'FREE'}</span></div>
                <div className="nexora-profile-theme-options">
                  <button type="button" className={editProfileTheme === 'default' ? 'selected' : ''} onClick={() => setEditProfileTheme('default')}><span className="nexora-theme-swatch theme-default"/><strong>Classic</strong><small>Free</small></button>
                  <button type="button" className={editProfileTheme === 'violet' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('violet')}><span className="nexora-theme-swatch theme-violet"/><strong>Violet</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileTheme === 'ocean' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('ocean')}><span className="nexora-theme-swatch theme-ocean"/><strong>Ocean</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileTheme === 'sunset' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('sunset')}><span className="nexora-theme-swatch theme-sunset"/><strong>Sunset</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileTheme === 'aurora' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileTheme('aurora')}><span className="nexora-theme-swatch theme-aurora"/><strong>Aurora</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileTheme === 'prism' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileTheme('prism')}><span className="nexora-theme-swatch theme-prism"/><strong>Prism</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileTheme === 'midnight' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('midnight')}><span className="nexora-theme-swatch theme-midnight"/><strong>Midnight</strong><small>Plus</small></button>
                  <button type="button" className={editProfileTheme === 'crimson' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('crimson')}><span className="nexora-theme-swatch theme-crimson"/><strong>Crimson</strong><small>Plus</small></button>
                  <button type="button" className={editProfileTheme === 'emerald' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileTheme('emerald')}><span className="nexora-theme-swatch theme-emerald"/><strong>Emerald</strong><small>Plus Max</small></button>
                  <button type="button" className={editProfileTheme === 'rose' ? 'selected' : ''} disabled={!isNexoraPlus} onClick={() => setEditProfileTheme('rose')}><span className="nexora-theme-swatch theme-rose"/><strong>Rose Quartz</strong><small>{isNexoraPlus ? 'Plus' : 'Requires Plus'}</small></button>
                  <button type="button" className={editProfileTheme === 'cyber' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileTheme('cyber')}><span className="nexora-theme-swatch theme-cyber"/><strong>Cyberpunk</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                  <button type="button" className={editProfileTheme === 'obsidian' ? 'selected' : ''} disabled={!isNexoraPlusMax} onClick={() => setEditProfileTheme('obsidian')}><span className="nexora-theme-swatch theme-obsidian"/><strong>Obsidian Gold</strong><small>{isNexoraPlusMax ? 'Plus Max' : 'Requires Plus Max'}</small></button>
                </div>
                <label className="nexora-accent-picker">PROFILE ACCENT <input type="color" value={editProfileAccent} onChange={event => setEditProfileAccent(event.target.value)}/><small>Choose your profile highlight color</small></label>
              </section>
              </> : <div className="nexora-ops-empty">Premium profile cosmetics are temporarily disabled by Nexora.</div>}
              <div className="nexora-editor-banner-row"><div><strong>Profile banner</strong><small>{bannerDraftFile ? 'New image preview — not uploaded yet' : profile?.banner_url ? 'Drag the image to reposition it' : 'Choose an image, then adjust its position'}</small></div><button type="button" className="nexora-editor-banner-button" onClick={() => bannerInputRef.current?.click()}>{bannerDraftFile || profile?.banner_url ? 'Choose another image' : 'Choose image'}</button></div>
              <div className={`nexora-banner-adjust-preview ${bannerPreviewImage ? 'has-image' : 'is-empty'}`} style={bannerPreviewStyle} onPointerDown={startBannerDrag} onPointerMove={moveBannerDrag} onPointerUp={stopBannerDrag} onPointerCancel={stopBannerDrag} title={bannerPreviewImage ? 'Drag to reposition your banner' : 'Choose a banner image first'}>
                {!bannerPreviewImage && <span>Your banner preview will appear here</span>}
                {bannerPreviewImage && <span className="nexora-banner-drag-hint">↔ Drag to reposition</span>}
              </div>
              <div className="nexora-banner-controls">
                <label>ZOOM <strong>{Math.round(bannerAdjust.zoom * 100)}%</strong><input type="range" min="1" max="2.5" step="0.05" value={bannerAdjust.zoom} onChange={event => setBannerAdjust(current => ({ ...current, zoom: Number(event.target.value) }))} disabled={!bannerPreviewImage}/></label>
                <button type="button" className="nexora-editor-cancel" onClick={() => setBannerAdjust({ x: 50, y: 50, zoom: 1 })} disabled={!bannerPreviewImage}>Reset position</button>
              </div>
              <label>DISPLAY NAME<input value={editDisplayName} onChange={event => setEditDisplayName(event.target.value)} maxLength={32} required/></label>
              <section className="nexora-profile-server-tag-editor">
                <div className="nexora-decoration-picker-heading"><div><strong>Server Tag</strong><small>Choose one tag from a server you're a member of. It appears before your name across Nexora.</small></div><span>PROFILE</span></div>
                <label>YOUR SERVER TAG<select value={editSelectedServerTagCommunityId} onChange={event => setEditSelectedServerTagCommunityId(event.target.value)} disabled={profileTagCommunitiesLoading}>
                  <option value="">No server tag</option>
                  {profileTagCommunities.map(community => <option key={community.id} value={community.id}>{community.server_tag} · {community.name}</option>)}
                </select></label>
                {profileTagCommunitiesLoading ? <small>Loading your available server tags…</small> : profileTagCommunities.length === 0 ? <small>Join a server with an enabled Level 3 Server Tag to choose one here.</small> : <small>You can display one server tag at a time. Change or remove it whenever you like.</small>}
                {editSelectedServerTagCommunityId && (() => { const selectedTag = profileTagCommunities.find(item => item.id === editSelectedServerTagCommunityId); return selectedTag ? <div className="nexora-profile-server-tag-sample"><span className="nexora-profile-server-tag-chip"><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === selectedTag.server_tag_icon_url) ? selectedTag.server_tag_icon_url : 'nova'} size={14}/>{selectedTag.server_tag}</span><strong>{editDisplayName || profile?.display_name || 'Your name'}</strong></div> : null })()}
              </section>
              <label className="nexora-profile-about-field">ABOUT ME<textarea value={editAboutMe} onChange={event => setEditAboutMe(event.target.value)} maxLength={190} rows={5} placeholder="Tell the community a little about yourself…"/><small>{editAboutMe.length}/190 characters · Line breaks are shown on your profile.</small></label>
              <section className="nexora-profile-showcase-editor">
                <div className="nexora-decoration-picker-heading"><div><strong>Profile showcase</strong><small>Show people what you enjoy. Add up to five items in each list, separated by commas.</small></div><span>FREE</span></div>
                <label>FAVORITE GAMES<input value={editFavoriteGames} onChange={event => { setEditFavoriteGames(event.target.value); const nextGames = event.target.value.split(',').map(game => game.trim()).filter(Boolean).slice(0, 5); if (editFeaturedGame && !nextGames.includes(editFeaturedGame)) setEditFeaturedGame('') }} maxLength={180} placeholder="Minecraft, Valorant, Roblox…"/></label>
                <label>FEATURED GAME<select value={editFeaturedGame} onChange={event => setEditFeaturedGame(event.target.value)}><option value="">No featured game</option>{editFavoriteGames.split(',').map(game => game.trim()).filter(Boolean).slice(0, 5).map(game => <option key={game} value={game}>{game}</option>)}</select><small>Highlight one game from your favorites on your profile.</small></label>
                <label>FAVORITE ACTIVITIES<input value={editFavoriteActivities} onChange={event => setEditFavoriteActivities(event.target.value)} maxLength={180} placeholder="Drawing, coding, music…"/></label>
                 <div className="nexora-showcase-badge-note"><Sparkles size={14}/> Badges are earned through XP or awarded by Nexora staff. You cannot assign your own badge.</div>
                <div className="nexora-showcase-order"><strong>SECTION ORDER</strong><small>Choose the order shown on your profile.</small>
                  {editShowcaseOrder.map((section, index) => <div key={section}><span>{({ about: 'About Me', games: 'Favorite Games', activities: 'Favorite Activities' })[section]}</span><div><button type="button" onClick={() => moveShowcaseSection(section, -1)} disabled={index === 0} aria-label={`Move ${section} up`}>↑</button><button type="button" onClick={() => moveShowcaseSection(section, 1)} disabled={index === editShowcaseOrder.length - 1} aria-label={`Move ${section} down`}>↓</button></div></div>)}
                </div>
              </section>
              <section className="nexora-custom-status-editor"><div className="nexora-decoration-picker-heading"><div><strong>Custom status</strong><small>Add a short message and an optional emoji.</small></div><span>{editCustomStatus.length}/60</span></div><div className="nexora-custom-status-controls"><label>EMOJI<select value={editCustomStatusEmoji} onChange={event => setEditCustomStatusEmoji(event.target.value)} aria-label="Custom status emoji"><option value="">No emoji</option>{['🎮','🎧','🎵','🎨','💻','📚','☕','🔥','✨','🌙','🚀','💤','❤️','😊','🎯'].map(emoji => <option key={emoji} value={emoji}>{emoji}</option>)}</select></label><label>STATUS MESSAGE<input value={editCustomStatus} onChange={event => setEditCustomStatus(event.target.value)} maxLength={60} placeholder="What are you up to?"/></label></div></section>
              <section className="nexora-profile-editor-preview-section">
                <div className="nexora-decoration-picker-heading"><div><strong>Full profile preview</strong><small>Everything updates here as you customize your profile.</small></div><span>LIVE</span></div>
                <div className={`nexora-profile-card nexora-profile-editor-preview profile-theme-${platformFeatureFlags.premium_cosmetics === false ? 'default' : editProfileTheme} profile-effect-${platformFeatureFlags.premium_cosmetics === false ? 'none' : editProfileEffect} profile-background-${platformFeatureFlags.premium_cosmetics === false ? 'none' : editProfileBackground}`} style={{ '--nexora-profile-accent': platformFeatureFlags.premium_cosmetics === false ? '#8b7cff' : editProfileAccent }}>
                  <div className={`nexora-profile-banner ${bannerPreviewImage ? 'has-custom-banner' : ''}`} style={bannerPreviewStyle}>
                    <div className="nexora-profile-banner-glow"/>
                    {!bannerPreviewImage && <span className="nexora-profile-brand">NEXORA</span>}
                  </div>
                  <div className="nexora-profile-main">
                    <div className="nexora-profile-avatar-wrap">
                      <Avatar name={editDisplayName || profile?.display_name || 'Your profile'} url={profile?.avatar_url} className="nexora-profile-avatar" decoration={platformFeatureFlags.premium_cosmetics === false ? 'none' : editAvatarDecoration}/>
                      <span className="nexora-profile-status is-online"/>
                    </div>
                    <div className="nexora-profile-identity">
                      <h2>{editSelectedServerTagCommunityId && profileTagCommunities.find(item => item.id === editSelectedServerTagCommunityId) && <span className="nexora-profile-server-tag-chip">{(() => { const tag = profileTagCommunities.find(item => item.id === editSelectedServerTagCommunityId); return <><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === tag.server_tag_icon_url) ? tag.server_tag_icon_url : 'nova'} size={14}/>{tag.server_tag}</> })()}</span>} {editDisplayName || profile?.display_name || 'Your profile'}</h2>
                      <p className="nexora-profile-user-tag">{renderMemberBadge(session.user.id)}{userTagLabel(profile?.user_tag)} · Nexora member</p>
                      {editCustomStatus.trim() && <p className="nexora-profile-editor-custom-status">{editCustomStatusEmoji && <span className="nexora-custom-status-emoji">{editCustomStatusEmoji}</span>}{editCustomStatus}</p>}
                    </div>
                    <div className="nexora-profile-divider"/>
                    {editShowcaseOrder.map(section => {
                      if (section === 'about') return <div className="nexora-profile-section" key="about"><h3>ABOUT ME</h3><p className="nexora-profile-about">{editAboutMe.trim() || 'Part of the Nexora community.'}</p></div>
                      if (section === 'games') {
                        const games = editFavoriteGames.split(',').map(game => game.trim()).filter(Boolean).slice(0, 5)
                        return games.length > 0 ? <div className="nexora-profile-section" key="games"><h3>FAVORITE GAMES</h3><div className="nexora-profile-game-grid">{editFeaturedGame && games.includes(editFeaturedGame) && <ProfileGameCard game={editFeaturedGame} featured/>}{games.filter(game => game !== editFeaturedGame).map(game => <ProfileGameCard key={game} game={game}/>)}</div></div> : null
                      }
                      if (section === 'activities') {
                        const activities = editFavoriteActivities.split(',').map(activity => activity.trim()).filter(Boolean).slice(0, 5)
                        return activities.length > 0 ? <div className="nexora-profile-section" key="activities"><h3>FAVORITE ACTIVITIES</h3><div className="nexora-profile-showcase-tags">{activities.map(activity => <span key={activity}>{activity}</span>)}</div></div> : null
                      }
                      return null
                    })}
                  </div>
                </div>
              </section>
              <div className="nexora-editor-footer"><span>{bannerDraftFile ? 'Banner uploads only when you save · ' : ''}{editAboutMe.length}/190 · {editCustomStatus.length}/60</span><button type="button" className="nexora-editor-cancel" onClick={() => { setProfileEditorOpen(false); setBannerDraftFile(null); setBannerDraftUrl('') }}>Cancel</button><button type="submit" className="nexora-editor-save" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save changes'}</button></div>
            </form> : <>
              <div className="nexora-voice-settings-heading"><span>MY ACCOUNT</span><h1>Account Information</h1><p>Manage your Nexora identity and the details connected to your account.</p></div>
              <section className="nexora-account-card">
                <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">PROFILE</span><h2>Your Nexora identity</h2><p>This is how other members see you across Nexora.</p></div><button type="button" onClick={openOwnProfileEditor}>Edit Profile</button></div>
                <div className="nexora-account-identity">
                  <div className="nexora-account-avatar-wrap"><Avatar name={profile?.display_name || 'Nexora user'} url={profile?.avatar_url} className="nexora-account-avatar"/><button type="button" onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}>{uploadingAvatar ? 'Uploading…' : 'Change avatar'}</button></div>
                  <div className="nexora-account-identity-copy"><strong>{profile?.display_name || 'Nexora user'}</strong><span>{userTagLabel(profile?.user_tag)}</span><small>Your display name and profile details are visible to other Nexora members.</small></div>
                </div>
              </section>
              <section className="nexora-account-card">
                <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">ACCOUNT DETAILS</span><h2>Personal information</h2><p>Information associated with your signed-in account.</p></div></div>
                <div className="nexora-account-detail-list">
                  <div className="nexora-account-detail"><span>EMAIL ADDRESS</span><strong>{session?.user?.email || 'Not available'}</strong><small>Your sign-in email address.</small></div>
                  <div className="nexora-account-detail"><span>DISPLAY NAME</span><strong>{profile?.display_name || 'Nexora user'}</strong><small>Change this from the Edit Profile button above.</small></div>
                  <div className="nexora-account-detail"><span>NEXORA TAG</span><strong>{userTagLabel(profile?.user_tag)}</strong><small>Share this tag so friends can find the right account.</small></div>
                </div>
              </section>
              <section className="nexora-account-card nexora-security-card">
                <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">SECURITY</span><h2>Change password</h2><p>Confirm your current password before choosing a new one.</p></div></div>
                <form className="nexora-security-form" onSubmit={changeAccountPassword}>
                  <label className="nexora-security-field">CURRENT PASSWORD<input type="password" autoComplete="current-password" value={securityPasswordCurrent} onChange={event => setSecurityPasswordCurrent(event.target.value)} required/></label>
                  <label className="nexora-security-field">NEW PASSWORD<input type="password" autoComplete="new-password" value={securityPasswordNew} onChange={event => setSecurityPasswordNew(event.target.value)} minLength={8} required/></label>
                  <label className="nexora-security-field">CONFIRM NEW PASSWORD<input type="password" autoComplete="new-password" value={securityPasswordConfirm} onChange={event => setSecurityPasswordConfirm(event.target.value)} minLength={8} required/></label>
                  <div className="nexora-security-form-actions"><button type="submit" className="nexora-security-submit" disabled={securityPasswordBusy || !securityPasswordCurrent || !securityPasswordNew || !securityPasswordConfirm}>{securityPasswordBusy ? 'Updating…' : 'Update Password'}</button></div>
                  {securityPasswordError && <p className="nexora-security-feedback is-error" role="alert">{securityPasswordError}</p>}
                  {securityPasswordMessage && <p className="nexora-security-feedback is-success" role="status">{securityPasswordMessage}</p>}
                </form>
              </section>
              <section className="nexora-account-card nexora-security-card">
                <div className="nexora-account-card-heading"><div><span className="nexora-account-eyebrow">SECURITY</span><h2>Change email address</h2><p>Current email: {session?.user?.email || 'Not available'}</p></div></div>
                <form className="nexora-security-form" onSubmit={changeAccountEmail}>
                  <label className="nexora-security-field">CURRENT PASSWORD<input type="password" autoComplete="current-password" value={securityEmailCurrentPassword} onChange={event => setSecurityEmailCurrentPassword(event.target.value)} required/></label>
                  <label className="nexora-security-field">NEW EMAIL ADDRESS<input type="email" autoComplete="email" value={securityEmailNew} onChange={event => setSecurityEmailNew(event.target.value)} required/></label>
                  <label className="nexora-security-field">CONFIRM NEW EMAIL<input type="email" autoComplete="email" value={securityEmailConfirm} onChange={event => setSecurityEmailConfirm(event.target.value)} required/></label>
                  <div className="nexora-security-form-actions"><button type="submit" className="nexora-security-submit" disabled={securityEmailBusy || !securityEmailCurrentPassword || !securityEmailNew || !securityEmailConfirm}>{securityEmailBusy ? 'Sending…' : 'Request Email Change'}</button></div>
                  {securityEmailError && <p className="nexora-security-feedback is-error" role="alert">{securityEmailError}</p>}
                  {securityEmailMessage && <p className="nexora-security-feedback is-success" role="status">{securityEmailMessage}</p>}
                </form>
              </section>
              <div className="nexora-account-settings-footer">Your account is secured by Supabase authentication. Never share your password or sign-in codes with anyone.</div>
            </>}
          </section> : <section className="nexora-voice-settings-content">
            <div className="nexora-voice-settings-heading"><span>VOICE &amp; VIDEO</span><h1>Audio Settings</h1><p>Choose your microphone and speakers, adjust levels, and fine-tune how Nexora processes your voice.</p></div>
            <div className="nexora-voice-settings-grid">
              <section className="nexora-audio-card nexora-audio-device-card">
                <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Mic size={19}/></span><div><h2>Input Device</h2><p>Microphone used to send your voice</p></div><span className="nexora-audio-live-dot"/></div>
                <label className="nexora-audio-label">MICROPHONE DEVICE</label>
                <NexoraSelect ariaLabel="Microphone device" value={voiceAudioSettings.inputDeviceId} onChange={value => updateVoiceAudioSetting('inputDeviceId', value)} options={[{ value: 'default', label: 'Default microphone' }, ...audioInputDevices.filter(device => device.deviceId && device.deviceId !== 'default').map((device, index) => ({ value: device.deviceId, label: device.label || `Microphone ${index + 1}` }))]}/>
                <div className="nexora-audio-device-foot"><span>{audioDevicesLoading ? 'Scanning devices…' : `${audioInputDevices.length || 0} input device${audioInputDevices.length === 1 ? '' : 's'} detected`}</span><button type="button" onClick={refreshAudioDevices} title="Refresh devices"><RefreshCw size={14}/> Refresh</button></div>
              </section>
              <section className="nexora-audio-card nexora-audio-device-card">
                <div className="nexora-audio-card-heading"><span className="nexora-audio-icon output"><Headphones size={19}/></span><div><h2>Output Device</h2><p>Speakers or headphones for incoming voice</p></div><span className="nexora-audio-live-dot"/></div>
                <label className="nexora-audio-label">SPEAKER DEVICE</label>
                <NexoraSelect ariaLabel="Speaker device" value={voiceAudioSettings.outputDeviceId} onChange={value => updateVoiceAudioSetting('outputDeviceId', value)} options={[{ value: 'default', label: 'Default output' }, ...audioOutputDevices.filter(device => device.deviceId && device.deviceId !== 'default').map((device, index) => ({ value: device.deviceId, label: device.label || `Speaker ${index + 1}` }))]}/>
                <div className="nexora-audio-device-foot"><span>{audioDevicesLoading ? 'Scanning devices…' : `${audioOutputDevices.length || 0} output device${audioOutputDevices.length === 1 ? '' : 's'} detected`}</span><button type="button" onClick={testSpeakers}><Volume2 size={14}/> Test speakers</button></div>
                {typeof document !== 'undefined' && !('setSinkId' in HTMLMediaElement.prototype) && <small className="nexora-audio-support-note">This environment may only support the system default output.</small>}
              </section>
            </div>
            <section className="nexora-audio-card nexora-audio-level-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><SlidersHorizontal size={19}/></span><div><h2>Input &amp; Output Levels</h2><p>Set comfortable levels for your voice and other people</p></div></div>
              <div className="nexora-audio-slider-row"><div className="nexora-audio-slider-copy"><label htmlFor="nexora-input-volume">Input Volume</label><small>Microphone sensitivity</small></div><input id="nexora-input-volume" type="range" min="0" max="200" step="1" value={voiceAudioSettings.inputVolume} onChange={event => updateVoiceAudioSetting('inputVolume', Number(event.target.value))}/><output>{voiceAudioSettings.inputVolume}%</output></div>
              <div className="nexora-audio-slider-row"><div className="nexora-audio-slider-copy"><label htmlFor="nexora-output-volume">Output Volume</label><small>Incoming voice volume</small></div><input id="nexora-output-volume" type="range" min="0" max="100" step="1" value={voiceAudioSettings.outputVolume} onChange={event => updateVoiceAudioSetting('outputVolume', Number(event.target.value))}/><output>{voiceAudioSettings.outputVolume}%</output></div>
            </section>
            <section className="nexora-audio-card nexora-audio-test-card">
              <div className="nexora-audio-test-top"><div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Activity size={19}/></span><div><h2>Microphone Test</h2><p>Speak normally to check your input level</p></div></div><button type="button" className={micTestRunning ? 'testing' : ''} onClick={micTestRunning ? stopMicrophoneTest : startMicrophoneTest}>{micTestRunning ? 'Stop Test' : 'Let’s Check'}</button></div>
              <div className="nexora-mic-meter" aria-label={`Microphone input level ${micTestLevel}%`}><span style={{ width: `${micTestLevel}%` }}/></div>
              <div className="nexora-mic-meter-caption"><span>{micTestRunning ? (micTestLevel > 2 ? 'Microphone is picking up sound' : 'Listening… speak into your microphone') : 'Microphone test is stopped'}</span><strong>{micTestRunning ? `${micTestLevel}%` : '—'}</strong></div>
            </section>
            <section className="nexora-audio-card nexora-audio-processing-card">
              <div className="nexora-audio-card-heading"><span className="nexora-audio-icon"><Sparkles size={19}/></span><div><h2>Voice Processing</h2><p>Optional microphone enhancements</p></div></div>
              {[
                ['echoCancellation', 'Echo Cancellation', 'Reduce audio from your speakers being picked up by your microphone.'],
                ['noiseSuppression', 'Noise Suppression', 'Reduce steady background noise such as fans and room noise.'],
                ['autoGainControl', 'Automatic Gain Control', 'Let the microphone automatically adjust its input level.']
              ].map(([key, title, description]) => <label className="nexora-audio-toggle-row" key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={Boolean(voiceAudioSettings[key])} onChange={event => updateVoiceAudioSetting(key, event.target.checked)}/><i/></label>)}
              <div className="nexora-audio-apply-row"><span>{joinedVoiceChannelId ? 'Apply changes to your current voice connection.' : 'Settings will be used the next time you join a voice room.'}</span><button type="button" onClick={applyVoiceAudioSettings} disabled={voiceSettingsApplying}>{voiceSettingsApplying ? <><LoaderCircle size={15} className="spin"/> Applying…</> : <><CheckCircle2 size={15}/> Apply Settings</>}</button></div>
            </section>
            {voiceSettingsError && <div className="nexora-audio-error"><AlertCircle size={16}/>{voiceSettingsError}</div>}
            <div className="nexora-audio-settings-footer">Nexora audio settings are stored locally on this device. Your microphone is only accessed when you test it or join a voice room.</div>
          </section>}
        </div>
      </> : mainView === 'elevate' ? <>
        <header className="chat-header"><div className="channel-heading"><Zap size={20}/><strong>Nexora Elevate</strong><span className="header-separator"/><span className="channel-description">{activeCommunity?.name || 'Server boosts'}</span></div><button type="button" className="nexora-settings-back" onClick={() => setMainView('channels')}>Back to server</button></header>
        <div className="nexora-elevate-page">
          <section className="nexora-elevate-hero">
            <div className="nexora-elevate-hero-copy"><span className="nexora-elevate-eyebrow">SERVER SUPPORT</span><h1>Nexora Elevate</h1><p>Boost {activeCommunity?.name || 'this server'} to unlock new community milestones together.</p></div>
            <div className="nexora-elevate-level-display"><span>SERVER LEVEL</span><strong>{elevateLevel}</strong><small>{elevateBoostCount} active boosts</small></div>
            <div className="nexora-elevate-progress"><div><strong>{elevateBoostCount} boosts</strong><span>{elevateLevel === 3 ? 'Level 3 achieved' : `${Math.max(0, elevateNextLevelTarget - elevateBoostCount)} more to Level ${elevateLevel + 1}`}</span></div><div className="nexora-elevate-progress-track"><span style={{ width: `${elevateProgress}%` }}/></div><small>Level milestones: 2 · 7 · 14 boosts</small></div>
          </section>
          <section className="nexora-elevate-section">
            <div className="nexora-elevate-section-heading"><div><span>SERVER MILESTONES</span><h2>Elevate levels</h2></div><small>Boosts from all members count together</small></div>
            <div className="nexora-elevate-level-grid">{[{ level: 1, target: 2, name: 'Rising' }, { level: 2, target: 7, name: 'Elevated' }, { level: 3, target: 14, name: 'Elite' }].map(item => <article key={item.level} className={elevateLevel >= item.level ? 'is-unlocked' : ''}><span className="nexora-elevate-level-number">LEVEL {item.level}</span><strong>{item.name}</strong><small>{item.target} server boosts</small><span className="nexora-elevate-level-status">{elevateLevel >= item.level ? 'Unlocked' : `${Math.max(0, item.target - elevateBoostCount)} more needed`}</span></article>)}</div>
          </section>
          <section className="nexora-elevate-section">
            <div className="nexora-elevate-section-heading"><div><span>YOUR BOOSTS</span><h2>Manage your boosts</h2></div><small>{myElevateBoosts.length} available entitlements</small></div>
            {elevateLoading ? <p className="nexora-elevate-muted">Loading your boosts…</p> : myElevateBoosts.length ? <div className="nexora-elevate-boost-list">{myElevateBoosts.map(boost => {
              const assignedServer = communities.find(community => community.id === boost.community_id)
              const cooldownUntil = boost.transfer_available_at ? new Date(boost.transfer_available_at).getTime() : 0
              const cooldownActive = !['owner', 'admin'].includes(userRole) && Boolean(boost.community_id && cooldownUntil > Date.now())
              const sourceLabel = boost.source === 'plus_max' ? 'Nexora Plus Max' : boost.source === 'purchased' ? 'Purchased boost' : 'Admin-granted boost'
              return <article className="nexora-elevate-boost-row" key={boost.id}><div className="nexora-elevate-boost-icon"><Zap size={18}/></div><div className="nexora-elevate-boost-info"><strong>{sourceLabel}</strong><small>{assignedServer ? `Supporting ${assignedServer.name}` : 'Not assigned to a server'}</small></div>{boost.community_id === activeCommunityId ? <span className="nexora-elevate-current-tag">Boosting here</span> : <button type="button" className="nexora-elevate-action" disabled={elevateLoading || cooldownActive || !activeCommunityId} onClick={() => transferElevateBoost(boost.id)}>{cooldownActive ? `Transfer available ${new Date(boost.transfer_available_at).toLocaleDateString()}` : boost.community_id ? 'Transfer here' : 'Boost this server'}</button>}</article>
            })}</div> : <p className="nexora-elevate-muted">You don't have any boosts yet. Nexora Plus Max includes 2 boosts while your membership is active.</p>}
          </section>
          <section className="nexora-elevate-purchase-card"><div><span>GET MORE SUPPORT</span><h2>Purchase additional boosts</h2><p>Purchased boosts will be separate from your Plus Max benefits and remain yours independently.</p></div><button type="button" disabled title="Payment checkout is not connected yet">Purchases coming soon</button></section>
          {['owner', 'admin'].includes(userRole) && <section className="nexora-elevate-section nexora-elevate-admin">
            <div className="nexora-elevate-section-heading"><div><span>STAFF CONTROLS</span><h2>Grant member boosts</h2></div><small>Owner and Admin only</small></div>
            <div className="nexora-elevate-admin-controls"><select value={elevateAdminTargetUserId} onChange={event => setElevateAdminTargetUserId(event.target.value)}><option value="">Choose a member</option>{allMembers.map(member => <option key={member.id} value={member.id}>{member.display_name || 'Nexora member'} · {userTagLabel(member.user_tag)}</option>)}</select><button type="button" disabled={!elevateAdminTargetUserId || elevateAdminBusy} onClick={() => manageElevateAdminBoost(true)}>{elevateAdminBusy ? 'Working…' : 'Grant boost'}</button><button type="button" className="danger" disabled={!elevateAdminTargetUserId || elevateAdminBusy} onClick={() => manageElevateAdminBoost(false)}>Remove admin boost</button></div>
            <p className="nexora-elevate-muted">Admin-granted boosts are tracked separately and are not removed when a Plus Max membership ends.</p>
          </section>}
          <section className="nexora-elevate-section"><div className="nexora-elevate-section-heading"><div><span>SERVER SUPPORTERS</span><h2>Boosting this server</h2></div><small>{activeCommunityElevateBoosts.length} boosts</small></div>{activeCommunityElevateBoosts.length ? <div className="nexora-elevate-supporter-list">{activeCommunityElevateBoosts.map(boost => { const member = allMembers.find(item => item.id === boost.user_id); return <div key={boost.id}><span className="nexora-elevate-supporter-avatar">{(member?.display_name || 'N').slice(0, 1).toUpperCase()}</span><strong>{member?.display_name || 'Nexora member'}</strong><small>{boost.source === 'plus_max' ? 'Plus Max' : boost.source === 'purchased' ? 'Purchased' : 'Admin grant'}</small></div> })}</div> : <p className="nexora-elevate-muted">No one has boosted this server yet. Be the first!</p>}</section>
        </div>
      </> : mainView === 'server-settings' ? <>
        <header className="chat-header"><div className="channel-heading"><Settings size={20}/><strong>Server Settings</strong><span className="header-separator"/><span className="channel-description">{activeCommunity?.name || 'Community'}</span></div><button type="button" className="nexora-settings-back" onClick={() => setMainView('channels')}>Back to server</button></header>
        <div className="nexora-server-settings">
          <aside className="nexora-settings-nav"><span className="nexora-settings-nav-title">{activeCommunity?.name || 'SERVER'}</span><button className={serverSettingsTab === 'community-suite' ? 'active' : ''} onClick={() => setServerSettingsTab('community-suite')}><Activity size={16}/> Community Suite</button><button className={serverSettingsTab === 'nexora-features' ? 'active' : ''} onClick={() => { setServerSettingsTab('nexora-features'); setServerFeatureHub('infinity') }}><Rocket size={16}/> Nexora Features</button>{isCommunityOwnerOrGlobalOwner && <button className={serverSettingsTab === 'server-tag' ? 'active' : ''} onClick={() => setServerSettingsTab('server-tag')}><Zap size={16}/> Server Tag</button>}{(isCommunityOwnerOrGlobalOwner || userRole === 'admin') && <><button className={serverSettingsTab === 'overview' ? 'active' : ''} onClick={() => setServerSettingsTab('overview')}><Info size={16}/> Overview</button><button className={serverSettingsTab === 'members' ? 'active' : ''} onClick={() => setServerSettingsTab('members')}><Users size={16}/> Members</button></>}{canManageCommunityRoles && <button className={serverSettingsTab === 'roles' ? 'active' : ''} onClick={() => { setServerSettingsTab('roles'); setCommunityRoleEditorOpen(false); loadCommunityRoles() }}><ShieldCheck size={16}/> Roles</button>}{(isCommunityOwnerOrGlobalOwner || userRole === 'admin') && <><button className={serverSettingsTab === 'channels' ? 'active' : ''} onClick={() => setServerSettingsTab('channels')}><Hash size={16}/> Channels</button><button className={serverSettingsTab === 'invites' ? 'active' : ''} onClick={() => { setServerSettingsTab('invites'); loadCommunityInvites() }}><UserPlus size={16}/> Invites</button><button className={serverSettingsTab === 'moderation' ? 'active' : ''} onClick={() => { setServerSettingsTab('moderation'); loadCommunityBans() }}><Gavel size={16}/> Moderation</button></>}{canManageAutomod && <button className={serverSettingsTab === 'automod' ? 'active' : ''} onClick={() => { setServerSettingsTab('automod'); loadCommunityAutomod() }}><ShieldAlert size={16}/> AutoMod</button>}{canViewAuditLog && <button className={serverSettingsTab === 'audit-log' ? 'active' : ''} onClick={() => { setServerSettingsTab('audit-log'); setAuditFilter('all'); setAuditSearch('') }}><ClipboardList size={16}/> Audit Log</button>}</aside>
          <section className="nexora-settings-content">
            {serverSettingsTab === 'community-suite' ? <NexoraCommunitySuite supabase={supabase} communityId={activeCommunityId} communityName={activeCommunity?.name} canManage={Boolean(isCommunityOwnerOrGlobalOwner || userRole === 'admin')} voiceStatus={voicePresenceStatus} joinedVoiceChannelId={joinedVoiceChannelId} voiceMemberCount={voiceMembers.length} liveShareCount={Object.keys(voiceLiveShares || {}).length} microphoneMuted={voiceMicMuted} deafened={voiceDeafened} onNotice={setNotice} onOpenAutoMod={() => { setServerSettingsTab('automod'); loadCommunityAutomod() }}/> : serverSettingsTab === 'nexora-features' ? <div className="nexora-server-feature-settings">
              <div className="nexora-settings-heading"><span>COMMUNITY EXPERIENCES</span><h1>Nexora Features</h1><p>All Nexora feature suites are organized here instead of taking up space in the server rail.</p></div>
              <nav className="nexora-server-feature-tabs" aria-label="Nexora feature suites">
                <button type="button" className={serverFeatureHub === 'infinity' ? 'active' : ''} onClick={() => setServerFeatureHub('infinity')}><Rocket size={16}/> Infinity</button>
                <button type="button" className={serverFeatureHub === 'evolution' ? 'active' : ''} onClick={() => setServerFeatureHub('evolution')}><TrendingUp size={16}/> Evolution</button>
                <button type="button" className={serverFeatureHub === 'universe' ? 'active' : ''} onClick={() => setServerFeatureHub('universe')}><Sparkles size={16}/> Universe</button>
                <button type="button" className={serverFeatureHub === 'gaming' ? 'active' : ''} onClick={() => setServerFeatureHub('gaming')}><Gamepad2 size={16}/> Gaming</button>
              </nav>
              {serverFeatureHub === 'infinity' ? <NexoraInfinityHub supabase={supabase} userId={session.user.id} profile={profile} community={activeCommunity} allMembers={allMembers} friends={friends} userRole={userRole} onNotice={setNotice} onOpenVoice={() => { setHomeMode(false); setMainView('channels') }}/> : serverFeatureHub === 'evolution' ? <NexoraEvolutionHub supabase={supabase} userId={session.user.id} profile={profile} community={activeCommunity} onNotice={setNotice} onOpenThemes={() => { setMainView('voice-settings'); setUserSettingsTab('marketplace') }}/> : serverFeatureHub === 'gaming' ? <NexoraGamingHub supabase={supabase} userId={session.user.id} community={activeCommunity} onNotice={setNotice}/> : <NexoraCommunityUniverse supabase={supabase} userId={session.user.id} profile={profile} community={activeCommunity} onlineMembers={onlineMembers} friends={friends} onNotice={setNotice} onOpenDiscovery={() => setMainView('discover')} onOpenVoice={() => { setHomeMode(false); setMainView('channels') }} onOpenSettings={() => { setMainView('voice-settings'); setUserSettingsTab('security') }}/>} 
            </div> : serverSettingsTab === 'server-tag' ? <>
              <div className="nexora-settings-heading"><span>NEXORA ELEVATE</span><h1>Server Tag</h1><p>Four-character server tags are unlocked at Level 3 (14 active boosts).</p></div>
              <section className="nexora-server-tag-settings">
                <div className="nexora-server-tag-level"><strong>LEVEL {elevateLevel}</strong><span>{elevateBoostCount}/14 boosts</span></div>
                {elevateLevel >= 3 ? <form onSubmit={event => { event.preventDefault(); saveCommunityServerTag() }}>
                  <label className="nexora-server-tag-privacy" htmlFor="nexora-server-public-toggle"><span><strong>Public server</strong><small>Turn this off to show “Private Server” when someone clicks the tag.</small>{serverTagPrivacySaving && <small>Updating privacy…</small>}</span><input id="nexora-server-public-toggle" type="checkbox" checked={communityServerTag?.is_public !== false} disabled={serverTagPrivacySaving} onChange={event => updateCommunityServerPrivacy(event.target.checked)}/></label>
                  <label className="nexora-server-tag-code-field" htmlFor="nexora-server-tag-code">FOUR-CHARACTER TAG<input id="nexora-server-tag-code" type="text" inputMode="text" autoComplete="off" spellCheck={false} value={serverTagDraft} onChange={event => setServerTagDraft(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,4))} maxLength={4} minLength={4} placeholder="NEXO" required/></label>
                  <div className="nexora-server-tag-icon-picker"><strong>CHOOSE YOUR NEXORA EMBLEM</strong><div role="group" aria-label="Server tag emblem">{SERVER_TAG_GLYPHS.map(icon => <button key={icon.value} type="button" className={serverTagIconDraft === icon.value ? 'active' : ''} aria-label={icon.label} aria-pressed={serverTagIconDraft === icon.value} onClick={() => setServerTagIconDraft(icon.value)}><span className={`nexora-server-tag-icon-art glyph-${icon.value}`}><ServerTagGlyph name={icon.value} size={25}/></span><small>{icon.label}</small></button>)}</div></div>
                  <div className="nexora-server-tag-preview"><span><ServerTagGlyph name={serverTagIconDraft} size={16}/> {serverTagDraft || 'TAG'}</span><strong>{profile?.display_name || 'Your name'}</strong></div>
                  <div className="nexora-settings-footer"><span>Tags must be unique across Nexora.</span><button type="submit" disabled={serverTagSaving || serverTagDraft.length !== 4}>{serverTagSaving ? 'Saving…' : 'Save Server Tag'}</button></div>
                  {communityServerTag?.server_tag && <button type="button" className="nexora-server-tag-remove" onClick={async () => { const { error } = await supabase.rpc('nexora_clear_community_server_tag', { _community_id: activeCommunityId }); if (error) setNotice(error.message); else { setCommunityServerTag(null); setServerTagDraft(''); setServerTagIconDraft('nova'); setNotice('Server tag removed.') } }}>Remove tag</button>}
                </form> : <div className="nexora-server-tag-locked"><strong>Reach Level 3 to unlock Server Tags</strong><p>Your server needs 14 active boosts.</p><button type="button" onClick={() => setMainView('elevate')}>View Elevate progress</button></div>}
              </section>
            </> : serverSettingsTab === 'channels' ? <>
            <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Channels</h1><p>Create, organize, and edit this community's text channels and voice rooms.</p></div>
            <form className="nexora-channel-settings-create" onSubmit={createChannel}>
              <input value={newChannel} onChange={event => setNewChannel(event.target.value)} placeholder="New channel name" maxLength={40} required />
              <NexoraSelect value={newChannelType} onChange={setNewChannelType} options={[{ value: 'text', label: 'Text channel' }, { value: 'voice', label: 'Voice room' }, { value: 'stage', label: 'Stage channel' }]} ariaLabel="New channel type" />
              <button type="submit" disabled={!newChannel.trim()}>Create channel</button>
            </form>
            <div className="nexora-channel-settings-list">
              {[...channels].sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0) || new Date(a.created_at || 0) - new Date(b.created_at || 0)).map(channel => <article className="nexora-channel-settings-card" key={channel.id}>
                <div className="nexora-channel-settings-title"><span>{channel.type === 'stage' ? <AudioLines size={16}/> : channel.type === 'voice' ? <Volume2 size={16}/> : <Hash size={16}/>}</span><strong>{channel.name}</strong><small>{channel.type === 'stage' ? 'STAGE' : channel.type === 'voice' ? 'VOICE' : 'TEXT'}</small></div>
                <label>CHANNEL NAME<input value={channel.name} maxLength={40} onChange={event => setChannels(current => current.map(item => item.id === channel.id ? { ...item, name: event.target.value } : item))}/></label>
                <label>DESCRIPTION<textarea value={channel.description || ''} maxLength={500} rows={2} placeholder="What is this channel for?" onChange={event => setChannels(current => current.map(item => item.id === channel.id ? { ...item, description: event.target.value } : item))}/></label>
                <div className="nexora-channel-settings-controls">
                  <label>TYPE<NexoraSelect value={channel.type} disabled={channel.id === activeChannel || channel.id === activeVoiceChannelId || channel.id === joinedVoiceChannelId} onChange={value => setChannels(current => current.map(item => item.id === channel.id ? { ...item, type: value } : item))} options={[{ value: 'text', label: 'Text' }, { value: 'voice', label: 'Voice' }, { value: 'stage', label: 'Stage' }]} ariaLabel={`Type for ${channel.name}`}/></label>
                  {['voice', 'stage'].includes(channel.type) && <label>USER LIMIT<input type="number" min="0" max="99" value={channel.user_limit ?? 0} onChange={event => setChannels(current => current.map(item => item.id === channel.id ? { ...item, user_limit: event.target.value } : item))}/></label>}
                  <label>ORDER<input type="number" min="0" value={channel.position ?? 0} onChange={event => setChannels(current => current.map(item => item.id === channel.id ? { ...item, position: event.target.value } : item))}/></label>
                </div>
                <div className="nexora-channel-settings-actions"><button type="button" onClick={() => saveManagedChannel(channel)} disabled={channelSettingsSavingId === channel.id}>{channelSettingsSavingId === channel.id ? 'Saving…' : 'Save channel'}</button><button type="button" className="danger" onClick={() => deleteManagedChannel(channel)}>Delete</button></div>
              </article>)}
              {channels.length === 0 && <p className="nexora-settings-empty">No channels yet. Create your first channel above.</p>}
            </div>
          </> : serverSettingsTab === 'invites' ? <>
            <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Invites</h1><p>Create invitation links, control their expiration and usage limits, and revoke old links.</p></div>
            <form className="nexora-invite-settings-create" onSubmit={createManagedCommunityInvite}>
              <label>EXPIRES AFTER<NexoraSelect value={inviteExpiryHours} onChange={setInviteExpiryHours} options={[{ value: '24', label: '24 hours' }, { value: '168', label: '7 days' }, { value: '720', label: '30 days' }, { value: 'never', label: 'Never' }]} ariaLabel="Invite expiration"/></label>
              <label>MAXIMUM USES<input type="number" min="1" step="1" value={inviteMaxUses} onChange={event => setInviteMaxUses(event.target.value)} placeholder="Unlimited"/></label>
              <button type="submit" disabled={communityInviteCreating}>{communityInviteCreating ? 'Creating…' : 'Create invite'}</button>
            </form>
            <div className="nexora-invite-settings-list">
              {communityInvitesLoading ? <p className="nexora-settings-empty">Loading invitations…</p> : communityInvites.map(invite => {
                const expired = invite.expires_at && new Date(invite.expires_at).getTime() <= Date.now()
                const exhausted = invite.max_uses !== null && Number(invite.uses) >= Number(invite.max_uses)
                const revoked = Boolean(invite.revoked_at)
                const status = revoked ? 'Revoked' : expired ? 'Expired' : exhausted ? 'Limit reached' : 'Active'
                return <article className="nexora-invite-settings-card" key={invite.id}>
                  <div><strong>{invite.code}</strong><span className={`nexora-invite-status ${revoked || expired || exhausted ? 'inactive' : 'active'}`}>{status}</span></div>
                  <p>{invite.max_uses ? `${invite.uses} / ${invite.max_uses} uses` : `${invite.uses} uses · Unlimited`} · {invite.expires_at ? `Expires ${new Date(invite.expires_at).toLocaleString()}` : 'Never expires'}</p>
                  <small>Created {new Date(invite.created_at).toLocaleString()}</small>
                  <div className="nexora-invite-settings-actions"><button type="button" onClick={() => copyManagedInvite(invite.code)}><Copy size={14}/> Copy link</button>{!revoked && !expired && !exhausted && <button type="button" className="danger" onClick={() => revokeCommunityInvite(invite.id)}>Revoke</button>}</div>
                </article>
              })}
              {!communityInvitesLoading && communityInvites.length === 0 && <p className="nexora-settings-empty">No invitations created yet.</p>}
            </div>
          </> : serverSettingsTab === 'overview' ? <>
            <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Overview</h1><p>Customize how your community appears to its members.</p></div>
            <form className="nexora-settings-form" onSubmit={saveCommunitySettings}>
              <div className="nexora-settings-banner" style={communitySettings.banner_url ? { backgroundImage: `linear-gradient(90deg, rgba(12,13,19,.78), rgba(12,13,19,.18)), url("${communitySettings.banner_url}")` } : undefined}><div className="nexora-settings-server-icon">{communitySettings.icon_url ? <img src={communitySettings.icon_url} alt="Community icon preview"/> : (communitySettings.name || 'N').slice(0,1).toUpperCase()}</div><div><strong>{communitySettings.name || 'Your community'}</strong><span>SERVER PREVIEW</span></div></div>
              <label>SERVER NAME<input value={communitySettings.name} onChange={event => setCommunitySettings(current => ({ ...current, name: event.target.value }))} maxLength={100} minLength={2} required disabled={!isCommunityOwnerOrGlobalOwner}/></label>
              <label>DESCRIPTION <small>{communitySettings.description.length}/500</small><textarea value={communitySettings.description} onChange={event => setCommunitySettings(current => ({ ...current, description: event.target.value }))} maxLength={500} rows={4} placeholder="Tell people what your community is about…" disabled={!isCommunityOwnerOrGlobalOwner}/></label>
              <div className="nexora-community-icon-upload">
                <div className="nexora-community-icon-upload-copy"><strong>SERVER ICON</strong><span>PNG, JPG or WebP · Up to 5 MB{userRole === 'owner' || userRole === 'admin' ? ' · GIF supported for Nexora staff' : ''}</span></div>
                <button type="button" onClick={() => communityIconInputRef.current?.click()} disabled={communityIconUploading || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')}>
                  {communityIconUploading ? 'Uploading…' : 'Upload image'}
                </button>
                <input ref={communityIconInputRef} type="file" accept={userRole === 'owner' || userRole === 'admin' ? 'image/png,image/jpeg,image/webp,image/gif' : 'image/png,image/jpeg,image/webp'} onChange={uploadCommunityIcon} hidden />
              </div>
              {isCommunityOwnerOrGlobalOwner && <>
                <div className="nexora-community-banner-upload">
                  <div className="nexora-community-icon-upload-copy"><strong>SERVER BANNER</strong><span>PNG, JPG or WebP · Up to 8 MB{(userRole === 'owner' || userRole === 'admin' || isNexoraPlusMax) ? ' · Animated GIF supported' : ''}</span></div>
                  <div className="nexora-community-banner-actions">
                    <button type="button" onClick={() => communityBannerInputRef.current?.click()} disabled={communityBannerUploading}>
                      {communityBannerUploading ? 'Uploading…' : 'Upload banner'}
                    </button>
                    {communitySettings.banner_url && <button type="button" className="secondary" onClick={() => setCommunitySettings(current => ({ ...current, banner_url: '' }))} disabled={communityBannerUploading}>Remove</button>}
                  </div>
                  <input ref={communityBannerInputRef} type="file" accept={(userRole === 'owner' || userRole === 'admin' || isNexoraPlusMax) ? 'image/png,image/jpeg,image/webp,image/gif' : 'image/png,image/jpeg,image/webp'} onChange={uploadCommunityBanner} hidden />
                </div>
                <label>OR USE A BANNER URL<input type="url" value={communitySettings.banner_url} onChange={event => setCommunitySettings(current => ({ ...current, banner_url: event.target.value }))} placeholder="https://example.com/banner.jpg"/></label>
                <div className="nexora-settings-footer"><span>Changes apply to this community only.</span><button type="submit" disabled={communitySettingsSaving || !communitySettings.name.trim()}>{communitySettingsSaving ? 'Saving…' : 'Save Changes'}</button></div>
              </>}
              {userRole === 'admin' && !isCommunityOwnerOrGlobalOwner && <p className="nexora-community-icon-staff-note">As a Nexora Admin, you can update this server's icon. Other server settings remain under its owner's control.</p>}
            </form>
            </> : serverSettingsTab === 'members' ? <>
              <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Members</h1><p>View everyone who belongs to this community and manage membership.</p></div>
              <div className="nexora-server-members-toolbar"><div><strong>{communityRoster.length + communityBots.length} members</strong><small>{onlineList.length} online · {offlineList.length} offline · {communityBots.length} bots</small></div><div className="nexora-server-member-search"><Search size={16}/><input value={serverMemberSearch} onChange={event => setServerMemberSearch(event.target.value)} placeholder="Search members and bots…" /></div></div>
              <section className="nexora-server-bots-manage">
                <div><strong>Server bots</strong><small>Official bots installed in this community</small></div>
                {[
                  { bot_key: 'nexora-music', name: 'Nexora Music', description: 'Music and voice-room queue controls', avatar_style: 'music' },
                  { bot_key: 'nexora-bot', name: 'Nexora Bot', description: 'Official Nexora server assistant', avatar_style: 'assistant' }
                ].map(bot => {
                  const installed = communityBots.some(item => item.bot_key === bot.bot_key)
                  return <div className="nexora-server-bot-manage-row" key={bot.bot_key}>
                    <span className={`nexora-server-bot-avatar ${bot.avatar_style}`}>{bot.avatar_style === 'music' ? <Music2 size={18}/> : <Bot size={18}/>}</span>
                    <span className="nexora-server-bot-manage-copy"><strong>{bot.name} <em>BOT</em></strong><small>{bot.description}</small></span>
                    {installed
                      ? <button type="button" className="installed" onClick={() => uninstallCommunityBot(bot.bot_key)} disabled={botInstallBusy === bot.bot_key || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')}>{botInstallBusy === bot.bot_key ? 'Working…' : 'Remove'}</button>
                      : <button type="button" onClick={() => installCommunityBot(bot.bot_key)} disabled={botInstallBusy === bot.bot_key || !(activeCommunity?.owner_id === session?.user?.id || userRole === 'owner')}>{botInstallBusy === bot.bot_key ? 'Adding…' : 'Add bot'}</button>}
                  </div>
                })}
                {!(isCommunityOwnerOrGlobalOwner || userRole === 'admin') && <small className="nexora-server-bots-permission-note">Only the server owner or Nexora owner can manage bots.</small>}
              </section>
              <div className="nexora-server-member-list">
                {communityRoster.filter(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(serverMemberSearch.trim().toLowerCase())).sort((a,b) => (a.display_name || '').localeCompare(b.display_name || '')).map(member => {
                  const isOwner = member.id === activeCommunity?.owner_id
                  const isOnline = onlineIds.has(member.id)
                  const canManage = (activeCommunity?.owner_id === session.user.id || userRole === 'owner') && !isOwner && member.id !== session.user.id
                  return <div className="nexora-server-member-row" key={member.id}>
                    <button type="button" className="nexora-member-profile-trigger nexora-server-member-avatar" onClick={event => openMemberProfilePreview(member, event, true)} onContextMenu={event => openMemberContextMenu(member, event, true)} title={`View ${member.display_name || 'member'}'s profile · right-click for actions`}><Avatar name={member.display_name} url={member.avatar_url}/><i className={isOnline ? 'online' : ''}/></button>
                    <div className="nexora-server-member-info"><strong>{getProfileServerTag(member) && <button type="button" className="nexora-profile-server-tag-chip" onClick={() => setProfileServerTagPreview(getProfileServerTag(member))} title="View server tag">{(() => { const tag = getProfileServerTag(member); return <><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === tag.server_tag_icon_url) ? tag.server_tag_icon_url : 'nova'} size={12}/>{tag.server_tag}</> })()}</button>} {member.display_name || 'Nexora user'} {member.id === session.user.id ? <small>(You)</small> : null}</strong><span>{userTagLabel(member.user_tag)}</span></div>
                    <span className={`nexora-server-member-status ${isOnline ? 'online' : ''}`}>{isOnline ? 'Online' : 'Offline'}</span>
                    {isOwner ? <span className="nexora-server-owner-pill"><Crown size={13}/> Owner</span> : <span className="nexora-server-member-pill">Member</span>}
                    {canManage && <div className="nexora-server-member-actions"><button type="button" onClick={() => moderateCommunityMember(member.id, 'kick')} title={`Kick ${member.display_name || 'member'}`}>Kick</button><button type="button" className="ban" onClick={() => moderateCommunityMember(member.id, 'ban')} title={`Ban ${member.display_name || 'member'}`}>Ban</button></div>}
                  </div>
                })}
                {communityRoster.filter(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(serverMemberSearch.trim().toLowerCase())).length === 0 && communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverMemberSearch.trim().toLowerCase())).length === 0 && <p className="nexora-server-members-empty">{communityRoster.length ? 'No members match your search.' : 'No members found in this community.'}</p>}
                {communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverMemberSearch.trim().toLowerCase())).map(bot => <div className="nexora-server-member-row nexora-server-member-bot-row" key={bot.bot_key}>
                  <button type="button" className="nexora-server-bot-avatar-button" onClick={() => setSelectedBotProfile(bot)} title={`View ${bot.name} profile`}><span className={`nexora-server-bot-avatar ${bot.avatar_style || 'assistant'}`}>{bot.avatar_style === 'music' ? <Music2 size={19}/> : <Bot size={19}/>}</span></button>
                  <div className="nexora-server-member-info"><strong>{bot.name || bot.bot_key} <em className="nexora-bot-badge">BOT</em></strong><span>Official Nexora bot</span></div>
                  <span className="nexora-server-member-status nexora-server-bot-online" title="Nexora Music is online"><i className="nexora-presence-dot is-online"/><span>Online</span></span>
                </div>)}
              </div>
              <p className="nexora-server-members-note">Membership changes apply only to {activeCommunity?.name || 'this community'}. The community owner cannot be removed.</p>
            </> : serverSettingsTab === 'moderation' ? <>
              <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Moderation</h1><p>Review active bans for this community and restore access when appropriate.</p></div>
              <section className="nexora-community-bans-card">
                <div className="nexora-community-bans-heading"><div><strong>Active community bans</strong><small>{communityBans.length} banned {communityBans.length === 1 ? 'member' : 'members'}</small></div><button type="button" onClick={loadCommunityBans} disabled={communityBansLoading}><RefreshCw size={14}/> Refresh</button></div>
                {communityBansLoading ? <div className="nexora-community-bans-empty">Loading community bans…</div> : communityBans.length ? <div className="nexora-community-bans-list">
                  {communityBans.map(item => {
                    const member = allMembers.find(person => person.id === item.user_id)
                    const moderator = allMembers.find(person => person.id === item.banned_by)
                    return <article className="nexora-community-ban-row" key={item.user_id}>
                      <Avatar name={member?.display_name || 'Nexora member'} url={member?.avatar_url}/>
                      <div><strong>{member?.display_name || 'Unknown member'}</strong><small>{userTagLabel(member?.user_tag)} · Banned by {moderator?.display_name || 'Community staff'}</small><p>{item.reason || 'No reason provided'} · {new Date(item.created_at).toLocaleString()}</p></div>
                      <button type="button" onClick={() => unbanCommunityMember(item.user_id)} disabled={communityUnbanBusyId === item.user_id}>{communityUnbanBusyId === item.user_id ? 'Removing…' : 'Unban'}</button>
                    </article>
                  })}
                </div> : <div className="nexora-community-bans-empty">There are no active bans in this community.</div>}
              </section>
            </> : serverSettingsTab === 'automod' ? <>
              <div className="nexora-settings-heading"><span>SERVER SAFETY</span><h1>AutoMod</h1><p>Automatically block invite links, unwanted links, banned words, and message flooding before they appear in chat.</p></div>
              <form className="nexora-automod-form" onSubmit={saveCommunityAutomod}>
                <div className="nexora-automod-rule-list">
                  <label className="nexora-automod-rule"><span><strong>Block invite links</strong><small>Stop Discord invite links and Nexora invite codes from being posted.</small></span><input type="checkbox" checked={automodSettings.block_invites} onChange={event => setAutomodSettings(current => ({ ...current, block_invites: event.target.checked }))}/></label>
                  <label className="nexora-automod-rule"><span><strong>Block external links</strong><small>Block messages containing HTTP or HTTPS links.</small></span><input type="checkbox" checked={automodSettings.block_external_links} onChange={event => setAutomodSettings(current => ({ ...current, block_external_links: event.target.checked }))}/></label>
                  <label className="nexora-automod-rule"><span><strong>Block banned words</strong><small>Check messages against your server's word list.</small></span><input type="checkbox" checked={automodSettings.block_banned_words} onChange={event => setAutomodSettings(current => ({ ...current, block_banned_words: event.target.checked }))}/></label>
                  {automodSettings.block_banned_words && <label className="nexora-automod-word-field">BANNED WORDS <small>Separate words or phrases with commas or new lines · Up to 30 entries</small><textarea value={automodWordsDraft} onChange={event => setAutomodWordsDraft(event.target.value)} rows={5} maxLength={1500} placeholder={'word to block\nanother phrase'}/></label>}
                  <label className="nexora-automod-rule"><span><strong>Anti-spam protection</strong><small>Block rapid message flooding in the same channel.</small></span><input type="checkbox" checked={automodSettings.anti_spam} onChange={event => setAutomodSettings(current => ({ ...current, anti_spam: event.target.checked }))}/></label>
                  {automodSettings.anti_spam && <label className="nexora-automod-limit">MESSAGE LIMIT <span><input type="number" min="3" max="12" value={automodSettings.max_messages_per_10_seconds} onChange={event => setAutomodSettings(current => ({ ...current, max_messages_per_10_seconds: Math.max(3, Math.min(12, Number(event.target.value) || 3)) }))}/> messages per 10 seconds</span></label>}
                </div>
                <div className="nexora-automod-save-row"><small>Rules are enforced by the database, not just the app interface.</small><button type="submit" disabled={automodSaving || automodLoading}>{automodSaving ? 'Saving…' : 'Save AutoMod rules'}</button></div>
              </form>
              <section className="nexora-automod-log-card">
                <div className="nexora-automod-log-heading"><div><strong>Recent AutoMod activity</strong><small>{automodEvents.length} blocked messages · latest 100</small></div><button type="button" onClick={loadCommunityAutomod} disabled={automodLoading}><RefreshCw size={14}/> Refresh</button></div>
                {automodLoading ? <div className="nexora-automod-empty">Loading AutoMod activity…</div> : automodEvents.length ? <div className="nexora-automod-log-list">{automodEvents.map(item => { const member = allMembers.find(person => person.id === item.user_id); const ruleLabel = item.rule_key === 'invite_link' ? 'Invite link blocked' : item.rule_key === 'external_link' ? 'External link blocked' : item.rule_key === 'banned_word' ? 'Banned word blocked' : 'Spam blocked'; return <article className="nexora-automod-log-row" key={item.id}><div><strong>{ruleLabel}</strong><small>{member?.display_name || 'Unknown member'} · {new Date(item.created_at).toLocaleString()}</small><p>{item.reason}</p>{item.content_excerpt && <blockquote>{item.content_excerpt}</blockquote>}</div></article> })}</div> : <div className="nexora-automod-empty"><ShieldAlert size={24}/><strong>No blocked messages yet</strong><span>When AutoMod blocks a message, the event will appear here.</span></div>}
              </section>
            </> : serverSettingsTab === 'audit-log' ? <>
              <div className="nexora-settings-heading"><span>SERVER SETTINGS</span><h1>Audit Log</h1><p>Review recent activity and changes made in this community.</p></div>
              <div className="nexora-audit-toolbar">
                <div className="nexora-audit-filters" role="group" aria-label="Filter audit events">
                  {[['all', 'All activity'], ['members', 'Members'], ['roles', 'Roles'], ['channels', 'Channels'], ['server', 'Server']].map(([value, label]) => <button type="button" key={value} className={auditFilter === value ? 'active' : ''} onClick={() => setAuditFilter(value)}>{label}</button>)}
                </div>
                <div className="nexora-audit-search"><Search size={16}/><input value={auditSearch} onChange={event => setAuditSearch(event.target.value)} placeholder="Search activity…" /></div>
                <button type="button" className="nexora-audit-refresh" onClick={loadCommunityAuditLogs} disabled={auditLogsLoading}><LoaderCircle size={15} className={auditLogsLoading ? 'spin' : ''}/> Refresh</button>
              </div>
              <div className="nexora-audit-list">
                {auditLogsLoading && !auditLogs.length ? <div className="nexora-audit-empty"><LoaderCircle size={20} className="spin"/> Loading audit history…</div> : auditLogs.filter(shouldShowAuditLog).map(log => {
                  const actor = allMembers.find(member => member.id === log.actor_id)
                  const target = auditTargetLabel(log)
                  const date = new Date(log.created_at)
                  const expanded = expandedAuditLogIds.has(log.id)
                  const detailEntries = auditDetailEntries(log)
                  const detailRoleName = log.details?.role_name || log.details?.target_name || ''
                  return <article className={`nexora-audit-row ${expanded ? 'is-expanded' : ''}`} key={log.id}>
                    <Avatar name={actor?.display_name || 'Nexora system'} url={actor?.avatar_url} className="nexora-audit-avatar"/>
                    <div className="nexora-audit-event">
                      <button type="button" className="nexora-audit-expand" aria-expanded={expanded} onClick={() => toggleAuditLogExpanded(log.id)}>
                        <span className="nexora-audit-expand-copy">
                          <span className="nexora-audit-event-title"><strong>{actor?.display_name || (log.actor_id ? 'Former member' : 'System')}</strong><span>{auditActionLabel(log)}</span></span>
                          <span className="nexora-audit-event-subtitle">{target !== '—' ? <><span className="nexora-audit-target">{target}</span> <span className="nexora-audit-category">· {auditCategory(log)}</span></> : <span className="nexora-audit-category">{auditCategory(log)}</span>}</span>
                        </span>
                        <ChevronDown size={16} className="nexora-audit-expand-icon"/>
                      </button>
                      {expanded && <div className="nexora-audit-details">
                        <div className="nexora-audit-details-heading">EVENT DETAILS</div>
                        {detailRoleName && <div className="nexora-audit-detail-line"><span>Role</span><strong>{detailRoleName}</strong></div>}
                        {log.target_user_id && <div className="nexora-audit-detail-line"><span>Affected member</span><strong>{allMembers.find(member => member.id === log.target_user_id)?.display_name || 'Former member'}</strong></div>}
                        {detailEntries.length > 0 ? <div className="nexora-audit-change-list">
                          <div className="nexora-audit-change-header"><span>CHANGE</span><span>BEFORE</span><span>AFTER</span></div>
                          {detailEntries.map(entry => <div className="nexora-audit-change-row" key={entry.key}>
                            <strong>{entry.label}</strong><span>{entry.oldValue}</span><span>{entry.newValue}</span>
                          </div>)}
                        </div> : <p className="nexora-audit-no-details">No field-by-field changes were recorded for this event.</p>}
                        <div className="nexora-audit-detail-footer"><span>Event ID</span><code>{log.id}</code></div>
                      </div>}
                    </div>
                    <time className="nexora-audit-time" dateTime={log.created_at} title={date.toLocaleString()}>{Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </article>
                })}
                {!auditLogsLoading && auditLogs.filter(shouldShowAuditLog).length === 0 && <div className="nexora-audit-empty"><ClipboardList size={26}/><strong>No activity found</strong><span>Changes made in this community will appear here.</span></div>}
              </div>
              <p className="nexora-server-members-note">Showing up to the latest 150 events. Access is controlled by the View Audit Log permission.</p>
            </> : <>
              <div className="nexora-settings-heading nexora-roles-heading"><span>SERVER SETTINGS</span><h1>Roles</h1><p>Create custom roles, choose their colors, and control what members can do.</p></div>
              {communityRoleEditorOpen ? <form className="nexora-role-editor" onSubmit={saveCommunityRole}>
                <div className="nexora-role-editor-top"><div><span className="nexora-role-eyebrow">ROLE CONFIGURATION</span><h2>{editingCommunityRoleId ? 'Edit role' : 'Create a role'}</h2></div><button type="button" className="nexora-role-close" onClick={() => setCommunityRoleEditorOpen(false)} aria-label="Close role editor"><X size={18}/></button></div>
                <div className="nexora-role-preview"><span className="nexora-role-preview-dot" style={{ backgroundColor: communityRoleDraft.color }}/><strong style={{ color: communityRoleDraft.color }}>{communityRoleDraft.name.trim() || 'New role'}</strong><small>ROLE PREVIEW</small></div>
                <label className="nexora-role-field">ROLE NAME<input value={communityRoleDraft.name} onChange={event => setCommunityRoleDraft(current => ({ ...current, name: event.target.value }))} maxLength={50} minLength={1} placeholder="e.g. Moderator" required/></label>
                <label className="nexora-role-field">ROLE COLOR<div className="nexora-role-color-control"><input type="color" value={communityRoleDraft.color} onChange={event => setCommunityRoleDraft(current => ({ ...current, color: event.target.value }))}/><code>{communityRoleDraft.color.toUpperCase()}</code></div></label>
                <div className="nexora-role-permissions-heading"><div><h3>Permissions</h3><p>Choose which actions members with this role are allowed to perform.</p></div><span>{COMMUNITY_ROLE_PERMISSIONS.filter(item => communityRoleDraft.permissions[item.key] === true).length} enabled</span></div>
                <div className="nexora-role-permissions">{COMMUNITY_ROLE_PERMISSIONS.map(permission => <label className="nexora-role-permission" key={permission.key}><span><strong>{permission.label}</strong><small>{permission.description}</small></span><input type="checkbox" checked={communityRoleDraft.permissions[permission.key] === true} onChange={event => setCommunityRoleDraft(current => ({ ...current, permissions: { ...current.permissions, [permission.key]: event.target.checked } }))}/></label>)}</div>
                <div className="nexora-role-editor-actions"><button type="button" className="nexora-role-cancel" onClick={() => setCommunityRoleEditorOpen(false)}>Cancel</button><button type="submit" disabled={communityRoleSaving || !communityRoleDraft.name.trim()}>{communityRoleSaving ? 'Saving…' : editingCommunityRoleId ? 'Save Role' : 'Create Role'}</button></div>
              </form> : <>
                <div className="nexora-roles-toolbar"><div><strong>{communityRoles.length} custom {communityRoles.length === 1 ? 'role' : 'roles'}</strong><small>{isCommunityOwnerOrGlobalOwner ? 'Higher roles appear first in the list.' : `You can manage roles below ${myHighestCommunityRole?.name || 'your role'}.`}</small></div>{canManageCommunityRoles && <button type="button" onClick={openNewCommunityRole}><Plus size={16}/> Create Role</button>}</div>
                {communityRolesLoading ? <div className="nexora-roles-empty">Loading community roles…</div> : communityRoles.length ? <div className="nexora-role-list">{communityRoles.map((role, index) => <article className={`nexora-role-row ${isCommunityOwnerOrGlobalOwner ? 'nexora-role-draggable' : ''} ${draggedCommunityRoleId === role.id ? 'is-dragging' : ''}`} key={role.id} draggable={isCommunityOwnerOrGlobalOwner} onDragStart={isCommunityOwnerOrGlobalOwner ? event => { setDraggedCommunityRoleId(role.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', role.id) } : undefined} onDragOver={isCommunityOwnerOrGlobalOwner ? event => event.preventDefault() : undefined} onDrop={isCommunityOwnerOrGlobalOwner ? event => { event.preventDefault(); const draggedId = event.dataTransfer.getData('text/plain') || draggedCommunityRoleId; reorderCommunityRoles(draggedId, role.id) } : undefined} onDragEnd={isCommunityOwnerOrGlobalOwner ? () => setDraggedCommunityRoleId(null) : undefined}>{isCommunityOwnerOrGlobalOwner && <span className="nexora-role-drag-handle" title="Drag to change role position">⠿</span>}<span className="nexora-role-row-dot" style={{ backgroundColor: role.color }}/><div className="nexora-role-row-main"><strong style={{ color: role.color }}>{role.name}</strong><small>{COMMUNITY_ROLE_PERMISSIONS.filter(item => role.permissions?.[item.key] === true).length} permissions enabled · Position {role.position}</small></div><span className="nexora-role-row-order">#{index + 1}</span>{canManageSpecificCommunityRole(role) && <><button type="button" onClick={() => openEditCommunityRole(role)}>Edit</button><button type="button" className="delete" onClick={() => deleteCommunityRole(role)}>Delete</button></>}</article>)}</div> : <div className="nexora-roles-empty"><ShieldCheck size={28}/><strong>No custom roles yet</strong><span>Create your first role to start organizing your community.</span></div>}
              </>}
              <p className="nexora-server-members-note">The community owner always has full control. Custom role permissions are stored per community.</p>
            </>}
          </section>
        </div>
      </> : mainView === 'voice-room' ? <>
        <header className="chat-header"><div className="channel-heading">{activeVoiceChannel?.type === 'stage' ? <AudioLines size={20}/> : <Headphones size={20}/>}<strong>{activeVoiceChannel?.name || 'Voice room'}</strong><span className="header-separator"/><span className="channel-description">{activeVoiceChannel?.type === 'stage' ? 'Stage channel' : 'Voice channel'} · {activeCommunity?.name || 'Community'}</span></div><div className="header-actions"><button title="Members" onClick={() => setNotice(`${onlineCount} member${onlineCount === 1 ? '' : 's'} online`)}><Users size={19}/></button></div></header>
        <div className="nexora-voice-room-layout">
          <div className="nexora-voice-room-page nexora-discord-voice-room">
            {activeVoiceChannel?.type === 'stage' ? <div className="nexora-stage-room">
              <div className="nexora-stage-hero"><div className="nexora-stage-live-mark"><AudioLines size={20}/></div><div><span>LIVE STAGE</span><h2>{activeVoiceChannel.name}</h2><p>{activeVoiceChannel.description || 'A place for the community to listen, discuss and share ideas.'}</p></div><div className="nexora-stage-count"><strong>{stageParticipants.length}</strong><span>IN STAGE</span></div></div>
              <section className="nexora-stage-section"><div className="nexora-stage-section-heading"><div><span>ON THE STAGE</span><h3>Speakers</h3></div><small>{stageParticipants.filter(item => item.role === 'speaker').length} speakers</small></div><div className="nexora-stage-speakers">{stageParticipants.filter(item => item.role === 'speaker').map(item => { const member = allMembers.find(person => person.id === item.user_id) || {}; return <article className="nexora-stage-speaker" key={item.user_id}><Avatar name={member.display_name || 'Nexora member'} url={member.avatar_url}/><strong>{member.display_name || 'Nexora member'}{item.user_id === session?.user?.id ? ' (You)' : ''}</strong><span>{item.user_id === session?.user?.id && voiceIsSpeaking ? 'Speaking' : 'Speaker'}</span>{canModerateStage && item.user_id !== session?.user?.id && <button type="button" disabled={stageActionBusy} onClick={() => setStageSpeaker(item.user_id, 'audience')}>Move to audience</button>}</article> })}{!stageParticipants.some(item => item.role === 'speaker') && <div className="nexora-stage-empty">No speakers yet. A moderator can invite someone onto the stage.</div>}</div></section>
              <section className="nexora-stage-section"><div className="nexora-stage-section-heading"><div><span>LISTENING IN</span><h3>Audience</h3></div><small>{stageParticipants.filter(item => item.role !== 'speaker').length} listeners</small></div><div className="nexora-stage-audience">{stageParticipants.filter(item => item.role !== 'speaker').map(item => { const member = allMembers.find(person => person.id === item.user_id) || {}; return <article key={item.user_id}><Avatar name={member.display_name || 'Nexora member'} url={member.avatar_url}/><span><strong>{member.display_name || 'Nexora member'}{item.user_id === session?.user?.id ? ' (You)' : ''}</strong>{item.hand_raised && <small>Hand raised</small>}</span>{canModerateStage && <button type="button" disabled={stageActionBusy} onClick={() => setStageSpeaker(item.user_id, 'speaker')}>Invite to speak</button>}</article> })}{!stageParticipants.some(item => item.role !== 'speaker') && <div className="nexora-stage-empty">The audience is empty. Join the stage to listen.</div>}</div></section>
              {joinedVoiceChannelId === activeVoiceChannel.id && voicePresenceStatus === 'connected' && <div className="nexora-stage-actions">{myStageParticipant?.role === 'speaker' ? <span>You are a speaker. Your microphone is available when you unmute.</span> : <><span>{myStageParticipant?.hand_raised ? 'Your hand is raised. Please wait for a moderator.' : 'Want to speak? Raise your hand and wait for an invitation.'}</span><button type="button" disabled={stageActionBusy || !myStageParticipant} onClick={toggleStageHand}>{stageActionBusy ? 'Updating…' : myStageParticipant?.hand_raised ? 'Lower hand' : 'Raise hand'}</button></>}</div>}
              {joinedVoiceChannelId !== activeVoiceChannel.id && <div className="nexora-stage-actions"><span>Connect to listen to this stage.</span><button type="button" onClick={() => openVoiceChannel(activeVoiceChannel)}>Join stage</button></div>}
            </div> : joinedVoiceChannelId && voicePresenceStatus === 'connected'
              ? <ScreenSharePanel roomId={joinedVoiceChannelId} members={voiceMembers} userId={session?.user?.id} signalChannel={voicePresenceChannelRef.current} openPickerRef={screenShareOpenPickerRef} openPickerPendingRef={screenSharePickerPendingRef} onLiveSharesChange={handleVoiceLiveSharesChange} onLiveUsersChange={handleVoiceLiveUsersChange}/>
              : <div className="nexora-voice-stage-empty"><span><Headphones size={30}/></span><strong>{activeVoiceChannel?.name || 'Choose a voice room'}</strong><p>{activeVoiceChannel ? joinedVoiceChannelId === activeVoiceChannel.id ? 'Connecting to voice…' : 'You are disconnected. Select this room to reconnect.' : 'Choose a voice room from the sidebar to connect.'}</p></div>}
            {!isActiveStageChannel && voiceMembers.length > 0 && <div className="nexora-voice-participant-grid">
              {voiceMembers.map(member => <div className={`nexora-voice-participant-card ${member.is_speaking ? 'is-speaking' : ''}`} key={member.user_id}>
                <span className="nexora-voice-participant-avatar"><Avatar name={member.display_name} url={member.avatar_url}/></span>
                <strong>{member.display_name}{member.user_id === session?.user?.id ? ' (You)' : ''}</strong>
                {voiceLiveUsers[member.user_id] && <span className="nexora-live-badge"><i/> LIVE</span>}
                <span className="nexora-voice-participant-flags">{member.mic_muted && <MicOff size={15}/>}{member.deafened && <VolumeX size={15}/>}</span>
              </div>)}
            </div>}
            {joinedVoiceChannelId && <div className="nexora-voice-bottom-dock">
              <button type="button" className={voiceMicMuted ? 'is-active' : ''} title={voiceMicMuted ? 'Unmute microphone' : 'Mute microphone'} onClick={toggleVoiceMic} disabled={voiceDeafened}>{voiceMicMuted ? <MicOff size={19}/> : <Mic size={19}/>}</button>
              <button type="button" className={voiceDeafened ? 'is-active' : ''} title={voiceDeafened ? 'Undeafen' : 'Deafen'} onClick={toggleVoiceDeafen}>{voiceDeafened ? <VolumeX size={19}/> : <Headphones size={19}/>}</button>
              <button type="button" className="share-control" title="Share your screen" onClick={() => { screenSharePickerPendingRef.current = true; screenShareOpenPickerRef.current?.() }}><MonitorUp size={19}/></button>
              <button type="button" className="disconnect-control" title="Disconnect" onClick={leaveVoiceRoom}><PhoneOff size={19}/></button>
            </div>}
          </div>
          <aside className="nexora-voice-chat-panel">
            <VoiceMusicBot supabase={supabase} roomId={activeVoiceChannelId} communityId={activeCommunityId} userId={session?.user?.id} isJoined={joinedVoiceChannelId === activeVoiceChannelId} voiceConnected={voicePresenceStatus === 'connected'} deafened={voiceDeafened}/>
            <div className="nexora-voice-chat-heading">
              <div><MessageSquare size={17}/><strong>Room Chat</strong></div>
              <span>{voiceChatMessages.length}</span>
            </div>
            <div className="nexora-voice-chat-messages">
              {voiceChatMessages.map(message => {
                const sender = message.user_id === session?.user?.id ? profile : (allMembers.find(member => member.id === message.user_id) || message.profiles)
                const senderName = message.user_id === session?.user?.id ? 'You' : (sender?.display_name || 'Nexora member')
                return <article className={`nexora-voice-chat-message ${message.user_id === session?.user?.id ? 'mine' : ''}`} key={message.id}>
                  <Avatar name={senderName} url={sender?.avatar_url}/>
                  <div className="nexora-voice-chat-message-body">
                    <div className="nexora-voice-chat-message-meta"><strong>{senderName}</strong><time>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>
                    <div className="nexora-rendered-message">{renderMessageContent(message.content)}</div>
                  </div>
                </article>
              })}
              {!voiceChatMessages.length && <div className="nexora-voice-chat-empty"><MessageSquare size={25}/><strong>No messages yet</strong><span>Say hello to everyone in this voice room.</span></div>}
              <div ref={voiceChatMessagesEndRef}/>
            </div>
            <form className="nexora-voice-chat-composer" onSubmit={sendVoiceChatMessage}>
              <FormattedComposerInput value={voiceChatDraft} onValueChange={setVoiceChatDraft} placeholder={joinedVoiceChannelId === activeVoiceChannelId && voicePresenceStatus === 'connected' ? 'Message the voice room…' : 'Connect to chat'} maxLength={4000} disabled={joinedVoiceChannelId !== activeVoiceChannelId || voicePresenceStatus !== 'connected'} mentionMembers={communityRoster}/>
              <button type="submit" aria-label="Send voice chat message" disabled={!voiceChatDraft.trim() || voiceChatBusy || joinedVoiceChannelId !== activeVoiceChannelId || voicePresenceStatus !== 'connected'}><Send size={16}/></button>
            </form>
            <div className="nexora-voice-chat-footer">{joinedVoiceChannelId === activeVoiceChannelId && voicePresenceStatus === 'connected' ? 'Messages are shared with this voice room.' : 'Join this voice room to send messages.'}</div>
          </aside>
        </div>      </> : mainView === 'admin' && ['owner', 'admin', 'moderator'].includes(userRole) ? <>
        <div className="nexora-admin-shell">
          <div className="nexora-admin-hero">
            <div className="nexora-admin-hero-mark"><ShieldCheck size={42}/></div>
            <div className="nexora-admin-hero-copy">
              <span>NEXORA CONTROL CENTER</span>
              <h1>NEXORA <em>ADMIN</em></h1>
              <p>Manage your platform, keep your community safe and growing.</p>
            </div>
            <div className="nexora-admin-system"><i/> SYSTEM ONLINE</div>
          </div>

          <div className="nexora-admin-workspace">
            <aside className="nexora-admin-nav">
              <span className="nexora-admin-nav-label">MANAGEMENT</span>
              {canAccessStaffTab('control') && <button className={adminTab === 'control' ? 'active' : ''} onClick={() => setAdminTab('control')}><Activity size={17}/> Control Center</button>}
              {canAccessStaffTab('operations') && <button className={adminTab === 'operations' ? 'active' : ''} onClick={() => setAdminTab('operations')}><TrendingUp size={17}/> Platform Operations</button>}
              {(canAccessStaffTab('support') || canAccessStaffTab('features')) && <button className={adminTab === 'support' ? 'active' : ''} onClick={() => setAdminTab('support')}><LifeBuoy size={17}/> Support & Features</button>}
              {canAccessStaffTab('overview') && <button className={adminTab === 'overview' ? 'active' : ''} onClick={() => setAdminTab('overview')}><Activity size={17}/> Overview</button>}
              {canAccessStaffTab('communities') && <button className={adminTab === 'communities' ? 'active' : ''} onClick={() => setAdminTab('communities')}><MessageCircle size={17}/> Communities</button>}
              {canAccessStaffTab('members') && <button className={adminTab === 'members' ? 'active' : ''} onClick={() => setAdminTab('members')}><Users size={17}/> Members</button>}
              {canAccessStaffTab('badges') && <button className={adminTab === 'badges' ? 'active' : ''} onClick={() => setAdminTab('badges')}><Sparkles size={17}/> Badges &amp; XP</button>}
              <div className="nexora-admin-nav-divider"/>
              <span className="nexora-admin-nav-label">ADMIN TOOLS</span>
              <button className={adminTab === 'permissions' ? 'active' : ''} onClick={() => setAdminTab('permissions')}><ShieldCheck size={17}/> Roles &amp; Permissions</button>
              {canAccessStaffTab('moderation') && <button className={adminTab === 'moderation' ? 'active' : ''} onClick={() => setAdminTab('moderation')}><Gavel size={17}/> Moderation</button>}
              {canAccessStaffTab('audit') && <><button className={adminTab === 'audit' ? 'active' : ''} onClick={() => setAdminTab('audit')}><ClipboardList size={17}/> Audit Logs</button><button className={adminTab === 'security' ? 'active' : ''} onClick={() => setAdminTab('security')}><ShieldAlert size={17}/> Security Center</button></>}
              {canAccessStaffTab('bot') && <button className={adminTab === 'bot' ? 'active' : ''} onClick={() => { setAdminTab('bot'); loadBotCampaigns() }}><MessageCircle size={17}/> Nexora Bot</button>}
              {userRole === 'owner' && <button className={adminTab === 'staff-permissions' ? 'active' : ''} onClick={() => setAdminTab('staff-permissions')}><Lock size={17}/> Staff Permissions</button>}
              <div className="nexora-admin-nav-footer">
                <span>YOUR ACCESS LEVEL</span>
                <strong><ShieldCheck size={16}/> {userRole ? userRole.toUpperCase() : roleLoading ? 'CHECKING…' : 'MEMBER'}</strong>
                <small>{userRole === 'owner' ? 'Full platform ownership' : userRole === 'admin' ? 'Platform administrator' : 'Platform moderator'}</small>
              </div>
            </aside>

            <main className="nexora-admin-main">
              {adminTab === 'staff-permissions' && userRole === 'owner' ? <NexoraStaffPermissions supabase={supabase} onNotice={setNotice}/> : adminTab === 'security' ? <NexoraAdminSecurityCenter entries={globalAuditLogs} members={allMembers} loading={moderationLoading} onRefresh={loadGlobalModeration} live={securityFeedLive} /> : adminTab === 'operations' ? <NexoraAdminOperations supabase={supabase} userId={session?.user?.id} userRole={userRole} staffPermissions={staffPermissions} onNotice={setNotice} onOpenTab={setAdminTab}/> : adminTab === 'support' ? <NexoraSupportCenter supabase={supabase} userId={session?.user?.id} userRole={userRole} staffPermissions={staffPermissions} isAdminView onNotice={setNotice}/> : adminTab === 'control' ? <NexoraAdminControlCenter supabase={supabase} allMembers={allMembers} onlineCount={onlineCount} adminRoles={adminRoles} adminAnalytics={adminAnalytics} staffPermissions={staffPermissions}/> : adminTab === 'overview' ? <>
                <div className="nexora-admin-section-heading">
                  <div><span>OVERVIEW</span><h2>Dashboard</h2><p>Here's what's happening across Nexora.</p></div>
                  <div className="nexora-admin-live-pill"><i/> Live overview</div>
                </div>
                <div className="nexora-admin-metrics">
                  <article className="nexora-admin-metric"><div className="nexora-admin-metric-icon purple"><Users size={21}/></div><strong>{allMembers.length.toLocaleString()}</strong><span>Total Members</span><small>Registered profiles</small></article>
                  <article className="nexora-admin-metric"><div className="nexora-admin-metric-icon green"><Activity size={21}/></div><strong>{onlineCount.toLocaleString()}</strong><span>Online Now</span><small>Currently online</small></article>
                  <article className="nexora-admin-metric"><div className="nexora-admin-metric-icon violet"><ShieldCheck size={21}/></div><strong>{adminRoles.filter(item => item.role === 'moderator' || item.role === 'admin' || item.role === 'owner').length.toLocaleString()}</strong><span>Staff Members</span><small>Owner, admins &amp; moderators</small></article>
                  <article className="nexora-admin-metric"><div className="nexora-admin-metric-icon amber"><Hash size={21}/></div><strong>{textChannels.length.toLocaleString()}</strong><span>Text Channels</span><small>Across your communities</small></article>
                </div>
                <div className="nexora-admin-analytics-grid">
                  <section className="nexora-admin-analytics-card">
                    <div className="nexora-admin-card-heading"><div><Activity size={19}/><strong>Community Growth</strong></div><span>LAST 7 DAYS</span></div>
                    <div className="nexora-admin-chart-summary"><strong>{adminAnalytics.communities.filter(item => item.created_at && new Date(item.created_at).getTime() >= Date.now() - 7 * 86400000).length}</strong><span>new communities this week</span></div>
                    <div className="nexora-admin-bar-chart" role="img" aria-label="New communities created over the last seven days">
                      {adminAnalyticsDays.map(day => <div className="nexora-admin-bar-column" key={day.key}><strong>{day.communityCount}</strong><div className="nexora-admin-bar-track"><i style={{ height: `${Math.max(day.communityCount ? 10 : 3, day.communityCount / maxCommunityGrowth * 100)}%` }}/></div><span>{day.label}</span></div>)}
                    </div>
                  </section>
                  <section className="nexora-admin-analytics-card">
                    <div className="nexora-admin-card-heading"><div><ShieldCheck size={19}/><strong>Moderation Activity</strong></div><span>LAST 7 DAYS</span></div>
                    <div className="nexora-admin-chart-summary"><strong>{adminAnalyticsDays.reduce((total, day) => total + day.moderationCount, 0)}</strong><span>platform actions this week</span></div>
                    <div className="nexora-admin-bar-chart moderation" role="img" aria-label="Moderation actions recorded over the last seven days">
                      {adminAnalyticsDays.map(day => <div className="nexora-admin-bar-column" key={day.key}><strong>{day.moderationCount}</strong><div className="nexora-admin-bar-track"><i style={{ height: `${Math.max(day.moderationCount ? 10 : 3, day.moderationCount / maxModerationActivity * 100)}%` }}/></div><span>{day.label}</span></div>)}
                    </div>
                  </section>
                </div>
                {adminAnalyticsLoading && <div className="nexora-admin-analytics-loading"><LoaderCircle size={14} className="spin"/> Updating platform analytics…</div>}
                <div className="nexora-admin-lower-grid">
                  <section className="nexora-admin-activity-card">
                    <div className="nexora-admin-card-heading"><div><Activity size={19}/><strong>Platform Activity</strong></div><span>{adminAnalytics.auditLogs.length} RECENT EVENTS</span></div>
                    {adminAnalytics.auditLogs.length ? <div className="nexora-admin-recent-events">{adminAnalytics.auditLogs.slice(0, 5).map(log => <div className="nexora-admin-recent-event" key={log.id}><span className="nexora-admin-event-dot"/><div><strong>{String(log.action || 'Platform action').replaceAll('_', ' ')}</strong><small>{log.reason || 'No additional details'}</small></div><time>{log.created_at ? new Date(log.created_at).toLocaleDateString() : '—'}</time></div>)}</div> : <div className="nexora-admin-activity-empty"><div><ClipboardList size={25}/></div><strong>No platform activity yet</strong><p>Global moderation and administrative actions will appear here.</p></div>}
                  </section>
                  <section className="nexora-admin-staff-card">
                    <div className="nexora-admin-card-heading"><div><ShieldCheck size={19}/><strong>Online Staff</strong></div><span>{adminRoles.filter(item => ['owner','admin','moderator'].includes(item.role) && onlineIds.has(item.user_id)).length} ONLINE</span></div>
                    <div className="nexora-admin-staff-list">
                      {adminRoles.filter(item => ['owner','admin','moderator'].includes(item.role) && onlineIds.has(item.user_id)).map(item => {
                        const person = allMembers.find(member => member.id === item.user_id)
                        if (!person) return null
                        return <div className="nexora-admin-staff-row" key={item.user_id}><Avatar name={person.display_name} url={person.avatar_url}/><div><strong>{person.display_name || 'Nexora user'}</strong><small>{item.role === 'owner' ? 'Owner' : item.role === 'admin' ? 'Admin' : 'Moderator'}</small></div><i/></div>
                      })}
                      {!adminRoles.some(item => ['owner','admin','moderator'].includes(item.role) && onlineIds.has(item.user_id)) && <div className="nexora-admin-staff-empty">No staff members are currently online.</div>}
                    </div>
                  </section>
                </div>
                <section className="nexora-admin-permission-banner"><div><ShieldCheck size={22}/></div><span><strong>Your administrator access</strong><small>{userRole === 'owner' ? 'You have full ownership of Nexora administration.' : userRole === 'admin' ? 'You have access to platform administration tools.' : 'You have moderator access to platform administration.'}</small></span><b>{userRole?.toUpperCase()}</b></section>
              </> : adminTab === 'communities' ? <section className="nexora-admin-communities-page">
                <div className="nexora-admin-section-heading"><div><span>PLATFORM DIRECTORY</span><h2>All Communities</h2><p>Inspect community settings, channels, members, roles, messages and moderation history.</p></div><button className="nexora-admin-refresh" onClick={loadAdminCommunities} disabled={adminCommunitiesLoading}><RefreshCw size={15}/> Refresh</button></div>
                <div className="nexora-admin-community-browser">
                  <aside className="nexora-admin-community-picker"><div className="nexora-admin-community-picker-head"><strong>Communities</strong><span>{adminCommunities.length}</span></div><input value={adminCommunitySearch} onChange={e => setAdminCommunitySearch(e.target.value)} placeholder="Search communities…"/><div className="nexora-admin-community-picker-list">
                    {adminCommunities.filter(x => `${x.name || ''} ${x.description || ''}`.toLowerCase().includes(adminCommunitySearch.toLowerCase())).map(x => <button type="button" key={x.id} className={selectedAdminCommunityId === x.id ? 'active' : ''} onClick={() => {setSelectedAdminCommunityId(x.id);setAdminCommunityTab('overview')}}><span className="nexora-admin-community-icon">{x.icon_url ? <img src={x.icon_url} alt=""/> : <MessageCircle size={17}/>}</span><span><strong>{x.name}</strong><small>{x.description || 'No description'}</small></span></button>)}
                    {!adminCommunitiesLoading && !adminCommunities.length && <p className="nexora-admin-community-empty">No communities found.</p>}
                  </div></aside>
                  <div className="nexora-admin-community-detail">
                    {!selectedAdminCommunityId ? <div className="nexora-admin-community-empty large">Select a community to inspect it.</div> : (() => {
                      const community = adminCommunities.find(x => x.id === selectedAdminCommunityId)
                      const person = id => adminCommunityData.profiles?.get(id)
                      const channelName = id => adminCommunityData.channels.find(x => x.id === id)?.name || 'Unknown channel'
                      return <>
                        <div className="nexora-admin-community-heading"><div className="nexora-admin-community-heading-icon">{community?.icon_url ? <img src={community.icon_url} alt=""/> : <MessageCircle size={24}/>}</div><div><span>COMMUNITY INSPECTION</span><h3>{community?.name}</h3><p>{community?.description || 'No description provided.'}</p></div><span className="nexora-admin-readonly-pill"><Eye size={13}/> READ ONLY</span></div>
                        <div className="nexora-admin-community-tabs">{['overview','channels','members','roles','messages','moderation'].map(t => <button type="button" key={t} className={adminCommunityTab===t?'active':''} onClick={()=>setAdminCommunityTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>)}</div>
                        {adminCommunityLoading ? <div className="nexora-admin-community-empty large"><LoaderCircle className="spin"/> Loading…</div> : adminCommunityTab==='overview' ? <>
                          <div className="nexora-admin-community-stats"><article><strong>{adminCommunityData.members.length}</strong><span>Members</span></article><article><strong>{adminCommunityData.channels.length}</strong><span>Channels</span></article><article><strong>{adminCommunityData.roles.length}</strong><span>Roles</span></article><article><strong>{adminCommunityData.messages.length}</strong><span>Recent messages</span></article></div>
                          <div className="nexora-admin-community-info-grid"><article><span>OWNER</span><strong>{person(community?.owner_id)?.display_name || 'Unknown owner'}</strong><small>{community?.owner_id || ''}</small></article><article><span>CREATED</span><strong>{community?.created_at ? new Date(community.created_at).toLocaleString() : 'Unknown'}</strong></article><article><span>UPDATED</span><strong>{community?.updated_at ? new Date(community.updated_at).toLocaleString() : 'Not available'}</strong></article></div>
                          <div className="nexora-admin-community-note"><ShieldCheck size={17}/> Read-only inspection. Private direct messages are excluded.</div>
                        </> : adminCommunityTab==='channels' ? <div className="nexora-admin-community-record-list">{adminCommunityData.channels.map(x=><article key={x.id}><span className="nexora-admin-community-record-icon">{x.type==='stage'?<AudioLines size={16}/>:x.type==='voice'?<Headphones size={16}/>:<Hash size={16}/>}</span><div><strong>{x.name}</strong><small>{x.type || 'text'} · {new Date(x.created_at).toLocaleString()}</small></div></article>)}{!adminCommunityData.channels.length&&<p className="nexora-admin-community-empty">No channels.</p>}</div>
                        : adminCommunityTab==='members' ? <div className="nexora-admin-community-record-list">{adminCommunityData.members.map(x=><article key={x.user_id}><Avatar name={x.profile?.display_name || 'Nexora user'} url={x.profile?.avatar_url}/><div><strong>{x.profile?.display_name || 'Nexora user'}</strong><small>{x.profile?.user_tag ? '#'+x.profile.user_tag : x.user_id} · Joined {new Date(x.joined_at).toLocaleDateString()}</small></div><span>{adminCommunityData.assignments.filter(a=>a.user_id===x.user_id).length} roles</span></article>)}</div>
                        : adminCommunityTab==='roles' ? <div className="nexora-admin-community-record-list">{adminCommunityData.roles.map(x=><article key={x.id}><i className="nexora-admin-community-role-dot" style={{background:x.color || '#888'}}/><div><strong>{x.name}</strong><small>Position {x.position} · {adminCommunityData.assignments.filter(a=>a.role_id===x.id).length} assigned</small><small>Permissions: {Object.keys(x.permissions || {}).filter(k=>x.permissions[k]).join(', ') || 'None listed'}</small></div></article>)}</div>
                        : adminCommunityTab==='messages' ? <div className="nexora-admin-community-messages"><div className="nexora-admin-community-message-note">Latest {adminCommunityData.messages.length} messages (maximum 200).</div>{adminCommunityData.messages.map(x=><article key={x.id}><div><strong>{x.profiles?.display_name || person(x.user_id)?.display_name || 'Nexora user'}</strong><small>#{channelName(x.channel_id)} · {new Date(x.created_at).toLocaleString()}</small></div><p>{x.content}</p></article>)}</div>
                        : <div className="nexora-admin-community-moderation"><section><h4>Community bans ({adminCommunityData.bans.length})</h4>{adminCommunityData.bans.map((x,i)=><article key={x.user_id+i}><strong>{person(x.user_id)?.display_name || 'Unknown member'}</strong><p>{x.reason || 'No reason provided'}</p><small>Banned by {person(x.banned_by)?.display_name || 'Unknown staff'} · {new Date(x.created_at).toLocaleString()}</small></article>)}</section><section><h4>Audit history ({adminCommunityData.auditLogs.length})</h4>{adminCommunityData.auditLogs.map(x=>{const details=x.details||{};const record=details.new||details.old||{};const action=String(x.action||'');const roleEvent=action.startsWith('community_member_roles.');const role=adminCommunityData.roles.find(r=>r.id===(record.role_id||details.role_id||x.target_id));const roleName=details.role_name||details.target_name||role?.name||'a role';const targetId=record.user_id||x.target_user_id;const targetPerson=person(targetId);const labels={'community_member_roles.insert':'Role assigned','community_member_roles.delete':'Role removed','community_members.insert':'Member joined','community_members.delete':'Member removed','community_bans.insert':'Member banned','community_bans.delete':'Member unbanned','channels.insert':'Channel created','channels.update':'Channel updated','channels.delete':'Channel deleted','community_roles.insert':'Role created','community_roles.update':'Role updated','community_roles.delete':'Role deleted','communities.update':'Community settings updated','communities.delete':'Community deleted','communities.insert':'Community created'};const title=labels[action]||action.replaceAll('_',' ').replace('.',' · ');const target=roleEvent?roleName+' · '+(targetPerson?.display_name||'Member'):action.startsWith('channels.')?(record.name||details.target_name||'Channel'):targetPerson?.display_name||details.target_name||record.name||x.target_type||'Community activity';return <article key={x.id}><strong>{title}</strong><p>{roleEvent?<><span>{action.endsWith('.insert')?'Assigned':'Removed'} </span><b>{roleName}</b><span> {action.endsWith('.insert')?'to':'from'} </span><b>{targetPerson?.display_name||'a member'}</b></>:target}</p><small>{person(x.actor_id)?.display_name||'System'} · {new Date(x.created_at).toLocaleString()}</small></article>})}</section></div>}
                      </>
                    })()}
                  </div>
                </div>
              </section> : adminTab === 'members' ? <section className="nexora-admin-members">
                <div className="nexora-admin-section-heading"><div><span>MANAGEMENT</span><h2>Members</h2><p>View Nexora accounts and manage platform roles.</p></div></div>
                <div className="nexora-admin-members-top"><div><strong>All members</strong><small>{allMembers.length} registered profiles</small></div><input value={roleSearch} onChange={event => setRoleSearch(event.target.value)} placeholder="Search members…" /></div>
                {userRole === 'owner' && <p className="nexora-admin-owner-note">As Owner, you can assign Admin, Moderator or Member. Your Owner role is protected.</p>}
                <div className="nexora-admin-member-list">
                  {allMembers.filter(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(roleSearch.toLowerCase())).map(member => {
                    const role = adminRoles.find(item => item.user_id === member.id)?.role || (member.id === session.user.id ? userRole : 'member')
                    return <div className="nexora-admin-member-row" key={member.id}>
                      <Avatar name={member.display_name} url={member.avatar_url}/>
                      <div className="nexora-admin-member-identity"><strong>{member.display_name || 'Nexora user'} {member.id === session.user.id ? '(You)' : ''}</strong><small>#{member.user_tag || '----'}</small></div>
                      <span className={`nexora-role-pill role-${role}`}>{role}</span>
                      {userRole === 'owner' && member.id !== session.user.id && <NexoraSelect className="nexora-admin-role-select" ariaLabel={`Role for ${member.display_name || 'member'}`} value={role} disabled={roleSavingId === member.id} onChange={value => changeMemberRole(member.id, value)} options={[{ value: 'member', label: 'Member' }, { value: 'moderator', label: 'Moderator' }, { value: 'admin', label: 'Admin' }]}/>}
                      {roleSavingId === member.id && <small>Saving…</small>}
                    </div>
                  })}
                  {!allMembers.some(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(roleSearch.toLowerCase())) && <p className="nexora-friends-empty">No members found.</p>}
                </div>
              </section> : adminTab === 'permissions' ? <section className="nexora-admin-permissions-page">
                <div className="nexora-admin-section-heading"><div><span>ACCESS CONTROL</span><h2>Roles &amp; Permissions</h2><p>Review platform roles. The Owner can configure Admin and Moderator dashboard access in Staff Permissions.</p></div><div className="nexora-admin-header-actions"><button type="button" className="nexora-admin-refresh" onClick={() => setAdminTab('members')}><Users size={15}/> Manage members</button>{userRole === 'owner' && <button type="button" className="nexora-admin-refresh" onClick={() => setAdminTab('staff-permissions')}><Lock size={15}/> Staff Permissions</button>}</div></div>
                <div className="nexora-admin-permission-role-grid">
                  {[
                    {key:'owner',title:'Owner',description:'Full platform ownership and final authority',tone:'owner'},
                    {key:'admin',title:'Admin',description:'Platform operations and staff tools',tone:'admin'},
                    {key:'moderator',title:'Moderator',description:'Community safety and report review',tone:'moderator'},
                    {key:'member',title:'Member',description:'Standard Nexora account access',tone:'member'}
                  ].map(role => <article className={`nexora-admin-permission-role ${role.tone}`} key={role.key}>
                    <div className="nexora-admin-permission-role-top"><span><ShieldCheck size={17}/></span><b>{role.key.toUpperCase()}</b></div>
                    <strong>{role.title}</strong><p>{role.description}</p>
                    <small>{allMembers.filter(member => (adminRoles.find(item => item.user_id === member.id)?.role || (member.id === session.user.id ? userRole : 'member')) === role.key).length.toLocaleString()} assigned accounts</small>
                  </article>)}
                </div>
                <section className="nexora-admin-permission-matrix">
                  <div className="nexora-admin-card-heading"><div><ShieldCheck size={19}/><strong>Platform permission matrix</strong></div><span>DEFAULT ACCESS · OWNER CONFIGURABLE</span></div>
                  <div className="nexora-admin-permission-table-wrap"><table className="nexora-admin-permission-table">
                    <thead><tr><th>Capability</th><th>Owner</th><th>Admin</th><th>Moderator</th><th>Member</th></tr></thead>
                    <tbody>
                      {[
                        ['Open admin dashboard',1,1,1,0],
                        ['Inspect communities',1,1,1,0],
                        ['Review and resolve reports',1,1,1,0],
                        ['View global audit logs',1,1,1,0],
                        ['Issue or revoke global moderation',1,1,0,0],
                        ['Manage official badges',1,1,0,0],
                        ['Send Nexora Bot announcements',1,1,0,0],
                        ['Change platform staff roles',1,0,0,0]
                      ].map(([label,...access]) => <tr key={label}><td>{label}</td>{access.map((allowed,index)=><td key={index}><span className={allowed ? 'allowed' : 'restricted'}>{allowed ? '✓' : '—'}</span></td>)}</tr>)}
                    </tbody>
                  </table></div>
                </section>
                <div className="nexora-admin-permission-security-note"><div><ShieldCheck size={20}/></div><span><strong>Protected role changes</strong><small>Only the Owner can change platform roles. The Owner account cannot be demoted through member management. These rules are enforced by the existing role-management flow, not just by hiding controls.</small></span></div>
                <section className="nexora-admin-permission-staff">
                  <div className="nexora-admin-card-heading"><div><Users size={19}/><strong>Platform staff</strong></div><span>{adminRoles.filter(item => ['owner','admin','moderator'].includes(item.role)).length} STAFF ACCOUNTS</span></div>
                  <div className="nexora-admin-permission-staff-list">
                    {adminRoles.filter(item => ['owner','admin','moderator'].includes(item.role)).map(item => {
                      const person = allMembers.find(member => member.id === item.user_id)
                      if (!person) return null
                      return <article key={item.user_id}><Avatar name={person.display_name || 'Nexora user'} url={person.avatar_url}/><span><strong>{person.display_name || 'Nexora user'}</strong><small>#{person.user_tag || '----'}</small></span><b className={`role-${item.role}`}>{item.role}</b></article>
                    })}
                    {!adminRoles.some(item => ['owner','admin','moderator'].includes(item.role)) && <p className="nexora-admin-permission-empty">No staff roles are assigned yet.</p>}
                  </div>
                </section>
              </section> : adminTab === 'badges' ? <section className="nexora-admin-badges-page">
                <div className="nexora-admin-section-heading"><div><span>COMMUNITY REWARDS</span><h2>Badges &amp; XP</h2><p>Members earn XP automatically. Staff can also award or revoke profile badges.</p></div><button type="button" className="nexora-admin-refresh" onClick={refreshMemberProgress}><RefreshCw size={15}/> Refresh</button></div>
                <div className="nexora-admin-badge-grant-card"><div><strong>Award a badge</strong><small>Only Nexora Owner and Admin accounts can manage official badges.</small></div><select value={badgeTargetUserId} onChange={event => setBadgeTargetUserId(event.target.value)}><option value="">Choose a member…</option>{allMembers.map(member => <option key={member.id} value={member.id}>{member.display_name || 'Nexora user'} · #{member.user_tag || '----'}</option>)}</select><select value={badgeToGrant} onChange={event => setBadgeToGrant(event.target.value)}><option value="gamer">Gamer</option><option value="creator">Creator</option><option value="artist">Artist</option><option value="developer">Developer</option><option value="community-builder">Community Builder</option></select><button type="button" disabled={!badgeTargetUserId || badgeActionBusy || !['owner','admin'].includes(userRole)} onClick={() => manageGlobalBadge(badgeTargetUserId, badgeToGrant, true)}>{badgeActionBusy ? 'Saving…' : 'Grant badge'}</button></div>
                <div className="nexora-admin-badge-member-list">{allMembers.map(member => { const xp = memberProgress.xp[member.id] || { xp: 0, level: 1 }; const badges = memberProgress.badges[member.id] || []; return <article key={member.id}><div className="nexora-admin-badge-member-identity"><Avatar name={member.display_name || 'Nexora user'} url={member.avatar_url}/><span><strong>{member.display_name || 'Nexora user'}</strong><small>Level {xp.level || 1} · {xp.xp || 0} XP</small></span></div><div className="nexora-admin-badge-pills">{badges.map(badge => <span key={badge.badge_key}>{badge.badge_key.replaceAll('-', ' ')}{badge.source === 'xp' ? ' · XP' : ''}{badge.source === 'admin' && <button type="button" disabled={badgeActionBusy || !['owner','admin'].includes(userRole)} onClick={() => manageGlobalBadge(member.id, badge.badge_key, false)} title="Revoke staff-awarded badge">×</button>}</span>)}{!badges.length && <small>No badges yet</small>}</div></article>})}</div>
              </section> : adminTab === 'bot' ? <section className="nexora-admin-bot-page">
                <div className="nexora-admin-section-heading"><div><span>OFFICIAL COMMUNICATIONS</span><h2>Nexora Bot</h2><p>Send official Nexora messages to every account or one selected member. Messages appear in the recipient's Direct Messages with the BOT badge.</p></div><span className="nexora-bot-badge large">BOT</span></div>
                {!['owner', 'admin'].includes(userRole) ? <div className="nexora-admin-access-card"><ShieldCheck size={24}/><strong>Admin access required</strong><p>Only Nexora Owner and Admin accounts can send bot messages.</p></div> : <>
                  <form className="nexora-bot-compose-card" onSubmit={submitNexoraBotMessage}>
                    <div className="nexora-bot-compose-heading"><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><div><strong>Nexora Bot <i className="nexora-bot-badge">BOT</i></strong><small>Official account · Messages are sent as Nexora Bot</small></div></div>
                    <div className="nexora-bot-audience-switch"><button type="button" className={botAudience === 'all' ? 'active' : ''} onClick={() => setBotAudience('all')}>All users</button><button type="button" className={botAudience === 'user' ? 'active' : ''} onClick={() => setBotAudience('user')}>One user</button></div>
                    {botAudience === 'user' && <div className="nexora-bot-target-picker"><label>RECIPIENT SEARCH<input value={botTargetSearch} onChange={event => setBotTargetSearch(event.target.value)} placeholder="Search name or tag…"/></label><label>SELECT MEMBER<select value={botTargetUserId} onChange={event => setBotTargetUserId(event.target.value)}><option value="">Choose a member</option>{allMembers.filter(member => member.id !== session.user.id && `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(botTargetSearch.toLowerCase())).map(member => <option key={member.id} value={member.id}>{member.display_name || 'Nexora member'} · #{member.user_tag || '----'}</option>)}</select></label></div>}
                    <label className="nexora-bot-field">MESSAGE TITLE <small>Optional · up to 120 characters</small><input value={botMessageTitle} onChange={event => setBotMessageTitle(event.target.value)} maxLength={120} placeholder="e.g. Nexora update"/></label>
                    <label className="nexora-bot-field">MESSAGE <textarea value={botMessageDraft} onChange={event => setBotMessageDraft(event.target.value)} maxLength={4000} rows={7} placeholder="Write an official message from Nexora Bot…" required/><small>{botMessageDraft.length}/4000 characters</small></label>
                    <div className="nexora-bot-compose-footer"><span>{botAudience === 'all' ? `Will be sent to every confirmed account except your own` : 'Will be sent only to the selected member'}</span><button type="submit" disabled={botSendBusy || !botMessageDraft.trim() || (botAudience === 'user' && !botTargetUserId)}><Send size={16}/> {botAudience === 'all' ? 'Review broadcast' : 'Send DM'}</button></div>
                  </form>
                  <section className="nexora-bot-history-card"><div className="nexora-bot-history-heading"><div><strong>Recent bot messages</strong><small>Latest 50 campaigns · delivery count recorded by the database</small></div><button type="button" onClick={loadBotCampaigns} disabled={botCampaignsLoading}><RefreshCw size={14}/> Refresh</button></div>
                    {botCampaignsLoading ? <p className="nexora-bot-history-empty">Loading bot history…</p> : botCampaigns.length ? <div className="nexora-bot-history-list">{botCampaigns.map(campaign => { const sender = allMembers.find(member => member.id === campaign.created_by); const target = allMembers.find(member => member.id === campaign.target_user_id); return <article key={campaign.id}><div className="nexora-bot-history-top"><strong>{campaign.title || 'Nexora Bot message'}</strong><span>{campaign.audience_type === 'all' ? 'ALL USERS' : 'INDIVIDUAL'}</span></div><p>{campaign.content}</p><small>{campaign.audience_type === 'all' ? `All users · ${Number(campaign.recipient_count || 0).toLocaleString()} delivered` : `To ${target?.display_name || 'Nexora member'} · ${Number(campaign.recipient_count || 0)} delivered`} · Sent by {sender?.display_name || 'Nexora staff'} · {new Date(campaign.created_at).toLocaleString()}</small></article>})}</div> : <p className="nexora-bot-history-empty">No Nexora Bot messages have been sent yet.</p>}
                  </section>
                </>}
                {botConfirmOpen && <div className="nexora-bot-confirm-backdrop" role="presentation"><section className="nexora-bot-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="nexora-bot-confirm-title"><span className="nexora-bot-confirm-icon"><MessageCircle size={22}/></span><h3 id="nexora-bot-confirm-title">Send to all Nexora users?</h3><p>This will deliver one Nexora Bot DM to every registered account except your own. The message cannot be recalled after delivery.</p><div><button type="button" className="secondary" onClick={() => setBotConfirmOpen(false)} disabled={botSendBusy}>Cancel</button><button type="button" onClick={executeNexoraBotSend} disabled={botSendBusy}>{botSendBusy ? 'Sending…' : 'Confirm broadcast'}</button></div></section></div>}
                </section> : adminTab === 'moderation' ? <section className="nexora-admin-moderation-page">
                <div className="nexora-admin-section-heading"><div><span>PLATFORM SAFETY</span><h2>Global Moderation</h2><p>Issue and review platform-wide warnings and bans.</p></div><button className="nexora-admin-refresh" onClick={loadGlobalModeration} disabled={moderationLoading}><RefreshCw size={15}/> {moderationLoading ? 'Refreshing…' : 'Refresh'}</button></div>
                {!['owner', 'admin', 'moderator'].includes(userRole) ? <div className="nexora-admin-access-card"><ShieldCheck size={24}/><strong>Staff access required</strong><p>Global moderation history is available to platform staff.</p></div> : <>
                  <div className="nexora-admin-reports-card">
                    <div className="nexora-admin-mod-list-heading">
                      <div><strong>Community &amp; DM reports</strong><small>Review member-submitted reports · {globalReports.length} total</small></div>
                      <div className="nexora-admin-mod-tabs">
                        {['open','resolved','dismissed','all'].map(status => <button type="button" key={status} className={reportStatusFilter === status ? 'active' : ''} onClick={() => setReportStatusFilter(status)}>{status === 'open' ? 'Open' : status[0].toUpperCase()+status.slice(1)}{status === 'open' ? ` (${globalReports.filter(report => report.status === 'open').length})` : ''}</button>)}
                      </div>
                    </div>
                    {reportsLoading ? <div className="nexora-admin-mod-empty"><LoaderCircle size={16} className="spin"/> Loading reports…</div> : globalReports.filter(report => reportStatusFilter === 'all' || report.status === reportStatusFilter).length === 0 ? <div className="nexora-admin-mod-empty"><ShieldCheck size={22}/> No {reportStatusFilter === 'all' ? '' : reportStatusFilter + ' '}reports.</div> : <div className="nexora-admin-report-list">
                      {globalReports.filter(report => reportStatusFilter === 'all' || report.status === reportStatusFilter).map(report => {
                        const reporter = allMembers.find(member => member.id === report.reporter_id)
                        const target = allMembers.find(member => member.id === report.reported_user_id)
                        const reviewer = allMembers.find(member => member.id === report.reviewed_by)
                        return <article className="nexora-admin-report" key={report.id}>
                          <div className="nexora-admin-report-top"><div><strong>{target?.display_name || 'Unknown member'}</strong><small>Reported by {reporter?.display_name || 'Nexora member'} · {new Date(report.created_at).toLocaleString()}</small></div><span className={`nexora-admin-mod-status ${report.status === 'open' ? 'active' : report.status === 'resolved' ? 'resolved' : 'revoked'}`}>{report.status}</span></div>
                          <div className="nexora-admin-report-reason"><b>{report.reason}</b><span>{report.context_type === 'direct_message' ? 'Direct message report' : report.context_type}</span></div>
                          {report.content_snapshot && <blockquote>{report.content_snapshot}</blockquote>}
                          {report.resolution_note && <p className="nexora-admin-report-note">Staff note: {report.resolution_note}</p>}
                          {report.reviewed_at && <small className="nexora-admin-report-review">Reviewed by {reviewer?.display_name || 'Staff'} · {new Date(report.reviewed_at).toLocaleString()}</small>}
                          {report.status === 'open' && <div className="nexora-admin-report-actions"><button type="button" onClick={() => updateGlobalReport(report, 'resolved')}>Mark resolved</button><button type="button" className="secondary" onClick={() => updateGlobalReport(report, 'dismissed')}>Dismiss</button></div>}
                        </article>
                      })}
                    </div>}
                  </div>
                  {['owner', 'admin'].includes(userRole) && <div className="nexora-admin-moderation-form">
                    <div className="nexora-admin-card-heading"><div><Gavel size={18}/><strong>New moderation action</strong></div><span>GLOBAL</span></div>
                    <div className="nexora-admin-mod-form-grid">
                      <label>MEMBER<NexoraSelect className="nexora-admin-mod-select" ariaLabel="Select member" value={moderationTargetId} onChange={setModerationTargetId} options={[{value:'',label:'Choose a member'}, ...allMembers.filter(member => member.id !== session.user.id && adminRoles.find(item => item.user_id === member.id)?.role !== 'owner' && (userRole === 'owner' || !['admin','moderator'].includes(adminRoles.find(item => item.user_id === member.id)?.role))).map(member => ({value:member.id,label:`${member.display_name || 'Nexora user'}${member.user_tag ? ` #${member.user_tag}` : ''}`}))]}/></label>
                      <label>EXPIRY <span className="nexora-admin-mod-optional">(leave empty for permanent)</span><input type="datetime-local" value={moderationExpiresAt} onChange={event => setModerationExpiresAt(event.target.value)} /></label>
                    </div>
                    <label className="nexora-admin-mod-reason">REASON<textarea value={globalModerationReason} onChange={event => setGlobalModerationReason(event.target.value)} maxLength={1000} rows={3} placeholder="Explain why this action is being issued…"/></label>
                    <div className="nexora-admin-mod-footer"><small>{globalModerationReason.length}/1000 characters · Actions are recorded in the global audit log.</small><div><button className="nexora-admin-mod-warning" onClick={() => submitGlobalModeration('issue_warning')} disabled={globalModerationBusy || !moderationTargetId || !globalModerationReason.trim()}><AlertCircle size={15}/> Issue warning</button><button className="nexora-admin-mod-ban" onClick={() => submitGlobalModeration('issue_ban')} disabled={globalModerationBusy || !moderationTargetId || !globalModerationReason.trim()}><Gavel size={15}/> Issue ban</button></div></div>
                  </div>}
                  <div className="nexora-admin-mod-list-card">
                    <div className="nexora-admin-mod-list-heading"><div><strong>Moderation history</strong><small>Latest 100 records of each type</small></div><div className="nexora-admin-mod-tabs"><button className={moderationListTab === 'warnings' ? 'active' : ''} onClick={() => setModerationListTab('warnings')}>Warnings ({globalWarnings.length})</button><button className={moderationListTab === 'bans' ? 'active' : ''} onClick={() => setModerationListTab('bans')}>Bans ({globalBans.length})</button></div></div>
                    {moderationLoading ? <div className="nexora-admin-mod-empty">Loading moderation records…</div> : (moderationListTab === 'warnings' ? globalWarnings : globalBans).length === 0 ? <div className="nexora-admin-mod-empty">No {moderationListTab} have been recorded.</div> : <div className="nexora-admin-mod-records">{(moderationListTab === 'warnings' ? globalWarnings : globalBans).map(record => {
                      const target = allMembers.find(member => member.id === record.user_id)
                      const actorId = moderationListTab === 'warnings' ? record.issued_by : record.banned_by
                      const actor = allMembers.find(member => member.id === actorId)
                      const isExpired = record.expires_at && new Date(record.expires_at).getTime() <= Date.now()
                      const isRevoked = Boolean(record.revoked_at)
                      const isActive = !isRevoked && !isExpired
                      return <article className="nexora-admin-mod-record" key={record.id}><div className="nexora-admin-mod-record-main"><div><strong>{target?.display_name || 'Unknown member'}</strong><small>Issued by {actor?.display_name || 'Nexora staff'} · {new Date(record.created_at).toLocaleString()}</small></div><span className={`nexora-admin-mod-status ${isActive ? 'active' : isRevoked ? 'revoked' : 'expired'}`}>{isActive ? 'Active' : isRevoked ? 'Revoked' : 'Expired'}</span></div><p>{record.reason}</p><small className="nexora-admin-mod-expiry">{record.expires_at ? `Expires ${new Date(record.expires_at).toLocaleString()}` : 'No expiry date'}</small>{isActive && ['owner', 'admin'].includes(userRole) && <button className="nexora-admin-mod-revoke" onClick={() => revokeGlobalModeration(moderationListTab === 'warnings' ? 'revoke_warning' : 'revoke_ban', record.id)} disabled={globalModerationBusy}>Revoke {moderationListTab === 'warnings' ? 'warning' : 'ban'}</button>}</article>
                    })}</div>}
                  </div>
                </>}
              </section> : <NexoraAdminAuditLogs entries={globalAuditLogs} members={allMembers} loading={moderationLoading} onRefresh={loadGlobalModeration} userRole={userRole} />}
            </main>
          </div>
        </div>
      </> : mainView === 'nexora-bot' ? <>
        <header className="chat-header"><div className="channel-heading"><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><strong>Nexora Bot</strong><span className="nexora-bot-badge">BOT</span><span className="header-separator"/><span className="channel-description">Official announcements and updates</span></div></header>
        <div className="nexora-bot-user-page"><div className="nexora-bot-user-intro"><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><div><div><h1>Nexora Bot</h1><span className="nexora-bot-badge large">BOT</span></div><p>Your connection to the Nexora team. Official announcements, important messages, and updates about new features and improvements.</p></div></div>
          <div className="nexora-bot-user-thread">{botMessagesLoading ? <div className="nexora-bot-user-empty">Loading official messages…</div> : botMessages.length ? botMessages.map(message => <article className="nexora-bot-user-message" key={message.id}><div className="nexora-bot-user-message-head"><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><div><strong>Nexora Bot <i className="nexora-bot-badge">BOT</i></strong><small>{new Date(message.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div></div>{message.title && <h3>{message.title}</h3>}<div className="nexora-rendered-message">{renderMessageContent(message.content)}</div></article>) : <div className="nexora-bot-user-empty"><MessageCircle size={30}/><strong>No messages yet</strong><span>Official messages from the Nexora team will appear here.</span></div>}</div>
          <div className="nexora-bot-user-footer"><ShieldCheck size={15}/> This is an official, read-only message channel. Replies are not monitored.</div>
        </div>
       </> : mainView === 'system' ? <>
        <header className="chat-header"><div className="channel-heading"><ShieldAlert size={20}/><strong>Nexora System</strong><span className="header-separator"/><span className="channel-description">Official account and moderation messages</span></div></header>
        <div className="nexora-system-page">
          <div className="nexora-system-intro"><span className="nexora-system-mark"><ShieldAlert size={23}/></span><div><span className="nexora-system-eyebrow">OFFICIAL NEXORA MESSAGES</span><h1>Nexora System</h1><p>Important account notices appear here.</p></div></div>
          <div className="nexora-system-thread">
            {pendingGlobalWarnings.length ? pendingGlobalWarnings.map(warning => <article className="nexora-system-warning" key={warning.id}><div className="nexora-system-warning-head"><span className="nexora-system-warning-icon"><ShieldAlert size={19}/></span><div><strong>Account Warning</strong><small>Nexora Moderation · {new Date(warning.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div><span className="nexora-system-warning-tag">GLOBAL WARNING</span></div><div className="nexora-system-warning-body"><p>Your account has received a global warning from Nexora moderation.</p><div className="nexora-system-reason"><span>REASON</span><p>{warning.reason}</p></div>{warning.expires_at && <p className="nexora-system-expiry">Expires: {new Date(warning.expires_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>}<p>Please review Nexora's community rules to avoid further moderation action.</p></div><div className="nexora-system-warning-footer"><span>This notice is visible only to you.</span><button type="button" disabled={warningAcknowledgingId === warning.id} onClick={() => acknowledgeGlobalWarning(warning)}>{warningAcknowledgingId === warning.id ? 'Acknowledging…' : 'I understand'}</button></div></article>) : <div className="nexora-system-empty"><ShieldCheck size={34}/><h2>You're all caught up</h2><p>There are no new Nexora system messages.</p><button type="button" onClick={() => setMainView('friends')}>Back to Friends</button></div>}
          </div>
        </div>
      </> : mainView === 'friends' ? <>
        <div className="nexora-friends-layout">
        <div className="nexora-friends-main">
        <header className="chat-header"><div className="channel-heading"><Users size={20}/><strong>Friends</strong><span className="header-separator"/><span className="channel-description">Your Nexora connections</span></div></header>
        <div className="nexora-friends-page">
          <div className="nexora-friends-top"><div><span className="nexora-eyebrow">YOUR COMMUNITY</span><h1>Friends</h1><p>Add people and start private conversations.</p></div><div className="nexora-friends-count">{friends.length} friends</div></div>
          <div className="nexora-friends-tabs">
            <button className={friendsTab === 'all' ? 'active' : ''} onClick={() => setFriendsTab('all')}>All</button>
            <button className={friendsTab === 'activity' ? 'active' : ''} onClick={() => setFriendsTab('activity')}>Activity{friends.filter(id => onlineIds.has(id)).length > 0 && <span>{friends.filter(id => onlineIds.has(id)).length}</span>}</button>
            <button className={friendsTab === 'pending' ? 'active' : ''} onClick={() => setFriendsTab('pending')}>Pending{friendRequests.length > 0 && <span>{friendRequests.length}</span>}</button>
          </div>
          {friendsTab === 'all' ? <>
            <section className="nexora-active-now-section">
              <div className="nexora-active-now-heading"><h3><span className="nexora-active-now-indicator"/>Active Now</h3><span>{friends.filter(id => onlineIds.has(id)).length} online</span></div>
              {friends.some(id => onlineIds.has(id)) ? <div className="nexora-active-now-list">{friends.filter(id => onlineIds.has(id)).map(id => {
                const member = allMembers.find(item => item.id === id)
                const presence = onlineMembers.find(item => item.user_id === id)
                if (!member) return null
                const status = getMemberPresenceStatus(id)
                return <button type="button" className="nexora-active-now-card" key={id} onClick={() => openDirectMessage(id)} title={`Message ${getFriendDisplayName(member)}`}>
                  <span className="nexora-active-now-avatar"><Avatar name={getFriendDisplayName(member)} url={member.avatar_url}/><i className={`nexora-status-dot is-${status}`}/></span>
                  <span className="nexora-active-now-details"><strong>{getFriendDisplayName(member, 'Nexora user')}</strong><small>{presence?.game_activity?.name ? `Playing ${presence.game_activity.name}` : status === 'idle' ? 'Away' : status === 'dnd' ? 'Do Not Disturb' : 'Online'}</small></span>
                  <MessageCircle size={16}/>
                </button>
              })}</div> : <p className="nexora-active-now-empty">When your friends are online, you'll see them here.</p>}
            </section>
            <section className="nexora-friend-add"><h3><UserPlus size={17}/> Add a friend</h3><div className="nexora-friend-search"><input value={friendSearch} onChange={event => setFriendSearch(event.target.value)} placeholder="Search name or username#tag (e.g. Khalid#4821)…"/><span>{friendSearch ? allMembers.filter(m => m.id !== session.user.id && memberMatchesSearch(m, friendSearch)).length : 'Find members'}</span></div>
              {friendSearch.trim() && <div className="nexora-friend-results">{allMembers.filter(m => m.id !== session.user.id && memberMatchesSearch(m, friendSearch)).slice(0, 8).map(member => <div className="nexora-friend-row" key={member.id}><Avatar name={member.display_name} url={member.avatar_url}/><div className="nexora-friend-person"><strong>{member.display_name || 'Nexora user'}</strong><small className="nexora-user-tag">{userTagLabel(member.user_tag)} · {friends.includes(member.id) ? 'Already friends' : friendRequests.some(r => r.user_id === session.user.id && r.friend_id === member.id) ? 'Request sent' : 'Nexora member'}</small></div><button disabled={friends.includes(member.id) || friendRequests.some(r => r.user_id === session.user.id && r.friend_id === member.id)} onClick={() => sendFriendRequest(member.id)}>{friends.includes(member.id) ? 'Friends' : 'Add friend'}</button></div>)}{!allMembers.some(m => m.id !== session.user.id && memberMatchesSearch(m, friendSearch)) && <p className="nexora-friends-empty">No members found. Check the name and tag.</p>}</div>}
            </section>
            <section className="nexora-friend-section">
              <div className="nexora-friends-list-heading"><h3>Friends <span>{friends.length}</span></h3><div className="nexora-friends-list-search"><Search size={15}/><input value={friendListSearch} onChange={event => setFriendListSearch(event.target.value)} placeholder="Search your friends…"/></div></div>
              {(() => {
                const filteredIds = friends.filter(id => {
                  const member = allMembers.find(item => item.id === id)
                  return member && (!friendListSearch.trim() || memberMatchesSearch(member, friendListSearch) || getFriendDisplayName(member).toLowerCase().includes(friendListSearch.trim().toLowerCase()))
                })
                const sortedIds = [...filteredIds].sort((a, b) => {
                  const aPinned = pinnedFriends.find(item => item.friend_id === a)
                  const bPinned = pinnedFriends.find(item => item.friend_id === b)
                  if (aPinned || bPinned) {
                    if (!aPinned) return 1
                    if (!bPinned) return -1
                    return new Date(bPinned.pinned_at).getTime() - new Date(aPinned.pinned_at).getTime()
                  }
                  const favoriteOrder = Number(favoriteFriendIds.includes(b)) - Number(favoriteFriendIds.includes(a))
                  if (favoriteOrder) return favoriteOrder
                  const onlineOrder = Number(onlineIds.has(b)) - Number(onlineIds.has(a))
                  if (onlineOrder) return onlineOrder
                  const aName = getFriendDisplayName(a, '')
                  const bName = getFriendDisplayName(b, '')
                  return aName.localeCompare(bName)
                })
                const pinnedCount = sortedIds.filter(id => pinnedFriends.some(item => item.friend_id === id)).length
                const favoriteCount = sortedIds.filter(id => !pinnedFriends.some(item => item.friend_id === id) && favoriteFriendIds.includes(id)).length
                return sortedIds.map((id, index) => {
                  const member = allMembers.find(item => item.id === id)
                  const online = onlineIds.has(id)
                  const isFavorite = favoriteFriendIds.includes(id)
                  const isPinned = pinnedFriends.some(item => item.friend_id === id)
                  return <Fragment key={id}>
                    {index === 0 && isPinned && <div className="nexora-friends-group-label">PINNED</div>}
                    {index === pinnedCount && favoriteCount > 0 && <div className="nexora-friends-group-label">FAVORITES</div>}
                    {index === pinnedCount + favoriteCount && sortedIds.length > pinnedCount + favoriteCount && <div className="nexora-friends-group-label">ALL FRIENDS</div>}
                    <div className="nexora-friend-row">
                      <button type="button" className="nexora-member-profile-trigger nexora-friend-avatar" onClick={() => openDirectMessage(id)} onContextMenu={event => openMemberContextMenu(member, event)} title={`Message ${getFriendDisplayName(member, 'Nexora user')} · right-click for actions`}>{isPinned && <Pin className="nexora-friend-pin-avatar" size={13} aria-label="Pinned"/>}<Avatar name={member.display_name} url={member.avatar_url}/><i className={online ? 'online' : ''}/></button>
                      <div className="nexora-friend-person"><button type="button" className="nexora-message-author" onClick={() => openDirectMessage(id)} onContextMenu={event => openMemberContextMenu(member, event)} title={`Message ${getFriendDisplayName(member, 'Nexora user')}`}>{isPinned && <Pin className="nexora-friend-pin-name" size={12}/>} {getFriendDisplayName(member, 'Nexora user')}</button><small>{userTagLabel(member.user_tag)} · {online ? 'Online' : 'Offline'}</small></div>
                      <button className={isFavorite ? 'nexora-favorite-button active' : 'nexora-favorite-button'} title={isFavorite ? 'Remove from favorites' : 'Add to favorites'} aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'} onClick={() => toggleFavoriteFriend(id)}><Star size={16} fill={isFavorite ? 'currentColor' : 'none'}/></button>
                      <button onClick={() => openDirectMessage(id)}>Message</button>
                    </div>
                  </Fragment>
                })
              })()}
              {!friends.length && <p className="nexora-friends-empty">No friends yet. Search for a member above to send your first request.</p>}
              {friends.length > 0 && friendListSearch.trim() && !friends.some(id => { const member = allMembers.find(item => item.id === id); return member && memberMatchesSearch(member, friendListSearch) }) && <p className="nexora-friends-empty">No friends match that search.</p>}
            </section>
          </> : friendsTab === 'activity' ? <section className="nexora-friends-activity-feed">
            <div className="nexora-friends-activity-heading">
              <div><span className="nexora-eyebrow">YOUR PEOPLE</span><h2>Friends Activity</h2><p>See what your friends are doing on Nexora right now.</p></div>
              <span className="nexora-friends-activity-count">{friends.filter(id => onlineIds.has(id)).length} online</span>
            </div>
            <div className="nexora-friends-activity-filters" role="group" aria-label="Filter friends activity">
              <button type="button" className={friendsActivityFilter === 'all' ? 'active' : ''} aria-pressed={friendsActivityFilter === 'all'} onClick={() => setFriendsActivityFilter('all')}>All activity</button>
              <button type="button" className={friendsActivityFilter === 'playing' ? 'active' : ''} aria-pressed={friendsActivityFilter === 'playing'} onClick={() => setFriendsActivityFilter('playing')}>Playing</button>
              <button type="button" className={friendsActivityFilter === 'status' ? 'active' : ''} aria-pressed={friendsActivityFilter === 'status'} onClick={() => setFriendsActivityFilter('status')}>Status updates</button>
            </div>
            {(() => {
              const activityItems = friends.map(id => {
                const member = allMembers.find(item => item.id === id);
                const presence = onlineMembers.find(item => item.user_id === id);
                if (!member || !onlineIds.has(id)) return null;
                return { id, member, presence, game: presence?.game_activity || null, customStatus: member.custom_status?.trim() || '' };
              }).filter(Boolean).filter(item => {
                if (friendsActivityFilter === 'playing') return Boolean(item.game?.name);
                if (friendsActivityFilter === 'status') return Boolean(item.customStatus);
                return true;
              }).sort((a, b) => Number(Boolean(b.game?.name)) - Number(Boolean(a.game?.name)) || getFriendDisplayName(a.member).localeCompare(getFriendDisplayName(b.member)));
              return activityItems.length ? <div className="nexora-friends-activity-list">
                {activityItems.map(item => <article className="nexora-friends-activity-item" key={item.id}>
                  <button type="button" className="nexora-friends-activity-person" onClick={() => openMemberProfilePreview(item.member)} title={`View ${getFriendDisplayName(item.member)}'s profile`}>
                    <span className="nexora-friends-activity-avatar"><Avatar name={getFriendDisplayName(item.member)} url={item.member.avatar_url}/><i/></span>
                    <span><strong>{getFriendDisplayName(item.member)}</strong><small>{userTagLabel(item.member.user_tag)} · Online</small></span>
                  </button>
                  <div className="nexora-friends-activity-detail">
                    {item.game?.name ? <><span className="nexora-friends-activity-type"><Gamepad2 size={13}/> PLAYING NOW</span><GameActivityCard activity={item.game}/></> : item.customStatus ? <><span className="nexora-friends-activity-type"><Activity size={13}/> CUSTOM STATUS</span><p>{item.customStatus}</p></> : <><span className="nexora-friends-activity-type"><Activity size={13}/> ONLINE</span><p>Available on Nexora</p></>}
                  </div>
                  <button type="button" className="nexora-friends-activity-message" onClick={() => openDirectMessage(item.id)}><MessageCircle size={15}/> Message</button>
                </article>)}
              </div> : <div className="nexora-friends-activity-empty">
                <Activity size={30}/>
                <strong>{friendsActivityFilter === 'playing' ? 'No friends are playing right now' : friendsActivityFilter === 'status' ? 'No friends have a custom status' : 'No friends are online right now'}</strong>
                <span>Live activity appears here when your friends come online or start a supported game.</span>
                {friendsActivityFilter !== 'all' && <button type="button" onClick={() => setFriendsActivityFilter('all')}>Show all activity</button>}
              </div>;
            })()}
          </section> : <section className="nexora-friend-section"><h3>Incoming requests <span>{friendRequests.filter(r => r.friend_id === session.user.id).length}</span></h3>
            {friendRequests.filter(r => r.friend_id === session.user.id).map(request => { const member = allMembers.find(m => m.id === request.user_id); return <div className="nexora-friend-row" key={request.id}><Avatar name={member?.display_name} url={member?.avatar_url}/><div className="nexora-friend-person"><strong>{member?.display_name || 'Nexora member'}</strong><small>{userTagLabel(member?.user_tag)} · Wants to be your friend</small></div><button onClick={() => respondFriendRequest(request.id, 'accepted')}>Accept</button><button className="secondary" onClick={() => respondFriendRequest(request.id, 'declined')}>Decline</button></div>})}
            {!friendRequests.some(r => r.friend_id === session.user.id) && <p className="nexora-friends-empty">No incoming requests.</p>}
            <div className="nexora-pending-divider"/><h3>Sent requests <span>{friendRequests.filter(r => r.user_id === session.user.id).length}</span></h3>
            {friendRequests.filter(r => r.user_id === session.user.id).map(request => { const member = allMembers.find(m => m.id === request.friend_id); return <div className="nexora-friend-row" key={request.id}><Avatar name={member?.display_name} url={member?.avatar_url}/><div className="nexora-friend-person"><strong>{member?.display_name || 'Nexora member'}</strong><small>{userTagLabel(member?.user_tag)} · Request sent · waiting for response</small></div><span className="nexora-request-pending-label">Pending</span></div>})}
            {!friendRequests.some(r => r.user_id === session.user.id) && <p className="nexora-friends-empty">You haven't sent any friend requests.</p>}
          </section>}
        </div>
        </div>
        </div>
      </> : mainView === 'dm' ? <>
        <header className="chat-header"><div className="channel-heading"><MessageSquare size={20}/><strong>Direct Messages</strong><span className="header-separator"/><span className="channel-description">Private conversations and message requests</span></div></header>
        <div className={`nexora-dm-layout ${activeDm ? "has-docked-profile" : ""}`}>
          <aside className="nexora-dm-list">
            <div className="nexora-dm-tabs">
              <button className={dmTab === 'messages' ? 'active' : ''} onClick={() => { setDmTab('messages'); setActiveDm(null) }}>Messages</button>
              <button className={dmTab === 'requests' ? 'active' : ''} onClick={() => { setDmTab('requests'); setActiveDm(null) }}>Requests{dmConversations.filter(c => c.status === 'pending' && c.requested_by !== session.user.id).length > 0 && <span>{dmConversations.filter(c => c.status === 'pending' && c.requested_by !== session.user.id).length}</span>}</button>
            </div>
            {dmTab === 'messages' ? <>
              <h3>YOUR CONVERSATIONS</h3>
{botMessages.length > 0 && !botDmClosed && <div className="nexora-home-dm-row"><button type="button" className={`nexora-home-dm-item nexora-bot-dm-entry ${mainView === 'nexora-bot' ? 'active' : ''}`} onClick={() => { setHomeMode(true); setMainView('nexora-bot'); setActiveDm(null) }}><Avatar name="Nexora Bot" url="/nexora-bot-avatar.svg"/><span><strong>Nexora Bot <i className="nexora-bot-badge">BOT</i></strong><small>Official Nexora assistant</small></span></button><button type="button" className="nexora-home-dm-close" aria-label="Close Nexora Bot DM" title="Close DM" onClick={closeNexoraBotDm}><X size={14}/></button></div>}
              {dmConversations.filter(c => !closedDmIds.has(c.id) && (c.status === 'accepted' || c.requested_by === session.user.id)).map(conversation => { const otherId = conversation.user_one === session.user.id ? conversation.user_two : conversation.user_one; const member = allMembers.find(m => m.id === otherId); const displayName = getFriendDisplayName(otherId); const unreadCount = dmUnreadCounts[conversation.id] || 0; return <div key={conversation.id} className="nexora-home-dm-row"><button type="button" className={`nexora-home-dm-item ${activeDm?.id === conversation.id ? 'active' : ''}`} onClick={() => setActiveDm(conversation)}><Avatar name={displayName} url={member?.avatar_url}/><span><strong>{pinnedFriends.some(item => item.friend_id === otherId) && <Pin className="nexora-dm-pinned-icon" size={12}/>} {displayName}</strong><small>{conversation.status === 'pending' ? 'Request sent · Waiting' : `${userTagLabel(member?.user_tag)} · Private conversation`}</small></span>{unreadCount > 0 && <i className="nexora-dm-unread-badge">{unreadCount > 99 ? '99+' : unreadCount}</i>}</button><button type="button" className="nexora-home-dm-close" aria-label={`Close DM with ${displayName}`} title="Close DM" onClick={() => closeDmConversation(conversation)}><X size={14}/></button></div>})}
              {!dmConversations.some(c => c.status === 'accepted' || c.requested_by === session.user.id) && <p>No conversations yet. Open a profile and choose Message to start.</p>}
            </> : <>
              <h3>MESSAGE REQUESTS</h3>
              {dmConversations.filter(c => !closedDmIds.has(c.id) && c.status === 'pending' && c.requested_by !== session.user.id).map(conversation => { const otherId = conversation.user_one === session.user.id ? conversation.user_two : conversation.user_one; const member = allMembers.find(m => m.id === otherId); const displayName = getFriendDisplayName(otherId); const unreadCount = dmUnreadCounts[conversation.id] || 0; return <div key={conversation.id} className="nexora-home-dm-row"><button type="button" className={`nexora-home-dm-item ${activeDm?.id === conversation.id ? 'active' : ''}`} onClick={() => setActiveDm(conversation)}><Avatar name={displayName} url={member?.avatar_url}/><span><strong>{displayName}</strong><small>{userTagLabel(member?.user_tag)} · Wants to message you</small></span>{unreadCount > 0 && <i className="nexora-dm-unread-badge">{unreadCount > 99 ? '99+' : unreadCount}</i>}</button><button type="button" className="nexora-home-dm-close" aria-label={`Close DM with ${displayName}`} title="Close DM" onClick={() => closeDmConversation(conversation)}><X size={14}/></button></div>})}
              {!dmConversations.some(c => c.status === 'pending' && c.requested_by !== session.user.id) && <p>No message requests.</p>}
            </>}
          </aside>
          <div className="nexora-dm-chat">{activeDm ? <>
            <div className="nexora-dm-heading">{(() => { const id = activeDm.user_one === session.user.id ? activeDm.user_two : activeDm.user_one; const member = allMembers.find(m => m.id === id); if (!member) return <><Avatar name="Nexora member"/><div><strong>Nexora member</strong></div></>; return <><button type="button" className="nexora-member-profile-trigger" onClick={event => openMemberProfilePreview(member, event)} onContextMenu={event => openMemberContextMenu(member, event)} title={`View ${member.display_name || 'member'}'s profile · right-click for actions`}><Avatar name={member.display_name} url={member.avatar_url}/></button><div><button type="button" className="nexora-message-author" onClick={event => openMemberProfilePreview(member, event)} onContextMenu={event => openMemberContextMenu(member, event)}>{getFriendDisplayName(member)}</button><small>{userTagLabel(member.user_tag)} · {activeDm.status === 'pending' ? 'Message request' : 'Private conversation'}</small></div></>; })()}</div>
            {activeDm.status === 'pending' && activeDm.requested_by !== session.user.id && <div className="nexora-message-request-banner"><strong>Message request</strong><p>This person isn't your friend yet. Accept to move this conversation into your DMs, or decline to remove it.</p><div><button onClick={() => acceptMessageRequest(activeDm)}>Accept</button><button className="secondary" onClick={() => declineMessageRequest(activeDm)}>Decline</button></div></div>}
            {dmPins.length > 0 && <div className="nexora-dm-pinned-panel"><div className="nexora-dm-pinned-heading"><strong>📌 Pinned messages</strong><span>{dmPins.length}</span></div><div className="nexora-dm-pinned-list">{dmPins.map(pin => { const pinnedMessage = dmMessages.find(message => message.id === pin.message_id); if (!pinnedMessage) return null; const pinnedSender = pinnedMessage.sender_id === session.user.id ? 'You' : getFriendDisplayName(pinnedMessage.sender_id); return <div className="nexora-dm-pinned-item" key={pin.id}><span><strong>{pinnedSender}</strong><small>{pinnedMessage.content.startsWith('GIF:') ? 'GIF' : pinnedMessage.content}</small></span><button type="button" onClick={() => toggleDmPin(pinnedMessage)} title="Unpin message">Unpin</button></div>})}</div></div>}
             <div className="nexora-dm-messages" onClick={event => { if (!event.target.closest('.nexora-dm-action-menu')) setDmMenuMessageId('') }}>{dmMessages.map(message => { const sender = message.sender_id === session.user.id ? profile : allMembers.find(member => member.id === message.sender_id); const senderName = message.sender_id === session.user.id ? 'You' : getFriendDisplayName(sender); const repliedMessage = message.reply_to_id ? dmMessages.find(item => item.id === message.reply_to_id) : null; const isMine = message.sender_id === session.user.id; const isPinned = dmPins.some(pin => pin.message_id === message.id); return <article id={`dm-message-${message.id}`} className={`nexora-dm-message ${isMine ? 'mine' : ''} ${isPinned ? 'is-pinned' : ''}`} key={message.id} onContextMenu={event => { event.preventDefault(); const menuWidth = 210; const menuHeight = 570; setDmMenuPosition({ x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)), y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)) }); setDmMenuMessageId(message.id) }}><button type="button" className="nexora-member-profile-trigger nexora-dm-profile-trigger" onClick={event => openMemberProfilePreview(message.sender_id === session.user.id ? profile : (sender || { id: message.sender_id }), event)} onContextMenu={event => openMemberContextMenu(message.sender_id === session.user.id ? profile : (sender || { id: message.sender_id }), event)} title={`Actions for ${senderName}`}><Avatar name={senderName} url={sender?.avatar_url} className={isMine ? 'violet' : 'blue'}/></button><div className="nexora-dm-message-content"><div className="nexora-dm-message-meta"><button type="button" className="nexora-message-author" onClick={event => openMemberProfilePreview(message.sender_id === session.user.id ? profile : (sender || { id: message.sender_id }), event)} onContextMenu={event => openMemberContextMenu(message.sender_id === session.user.id ? profile : (sender || { id: message.sender_id }), event)} title={`Actions for ${senderName}`}>{senderName}</button><time>{new Date(message.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}{message.edited_at ? ' · edited' : ''}</time></div>{repliedMessage && <button type="button" className="nexora-dm-reply-quote" onClick={() => scrollToChatMessage('dm', repliedMessage.id)}><strong>Replying to {repliedMessage.sender_id === session.user.id ? 'yourself' : getFriendDisplayName(repliedMessage.sender_id)}</strong><span>{repliedMessage.content.startsWith('GIF:') ? 'GIF' : repliedMessage.content}</span></button>}{dmEditingId === message.id ? <div className="nexora-dm-edit-box"><input autoFocus value={dmEditDraft} maxLength={4000} onChange={event => setDmEditDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveDmMessageEdit(message) } if (event.key === 'Escape') { setDmEditingId(''); setDmEditDraft('') } }}/><button type="button" onClick={() => saveDmMessageEdit(message)} disabled={!dmEditDraft.trim()}>Save</button><button type="button" className="secondary" onClick={() => { setDmEditingId(''); setDmEditDraft('') }}>Cancel</button></div> : <div className="nexora-rendered-message">{renderMessageContent(message.content)}</div>}{renderReactions(message.id, 'dm')}{dmMenuMessageId === message.id && <div className="nexora-dm-action-menu nexora-message-action-menu" style={{ position: 'fixed', left: `${dmMenuPosition.x}px`, top: `${dmMenuPosition.y}px`, zIndex: 12000 }} onContextMenu={event => event.preventDefault()}>
                  <div className="nexora-dm-context-reactions">{['✅','❤️','☑️','😂'].map(emoji => <button type="button" key={emoji} title={`React with ${emoji}`} onClick={() => { toggleReaction(message.id, emoji, 'dm'); setDmMenuMessageId('') }}>{emoji}</button>)}<button type="button" title="More reactions" onClick={() => { setEmojiPicker(`dm:${message.id}`); setDmMenuMessageId('') }}>＋</button></div>
                  <div className="nexora-dm-context-divider"/>
                  <button type="button" onClick={() => { setEmojiPicker(`dm:${message.id}`); setDmMenuMessageId('') }}><Smile size={15}/> Add Reaction <ChevronRight size={13}/></button>
                   <button type="button" onClick={() => { setDmReplyTo(message); setDmMenuMessageId('') }}><MessageSquare size={15}/> Reply</button>
                   <button type="button" onClick={() => { setNotice('Forwarding messages is coming soon.'); setDmMenuMessageId('') }}><ArrowLeft size={15}/> Forward</button>
                   <button type="button" onClick={() => { setNotice('Threads are coming soon.'); setDmMenuMessageId('') }}><MessageSquare size={15}/> Create Thread</button>
                  {isMine && <button type="button" onClick={() => { setDmEditingId(message.id); setDmEditDraft(message.content.startsWith('GIF:') ? '' : message.content); setDmMenuMessageId('') }}><Pencil size={15}/> Edit Message</button>}
                  <button type="button" onClick={() => { toggleDmPin(message); setDmMenuMessageId('') }}><Pin size={15}/>{isPinned ? 'Unpin Message' : 'Pin Message'}</button>
                   <button type="button" onClick={() => { setNotice('Message bookmarks are coming soon.'); setDmMenuMessageId('') }}><Star size={15}/> Bookmark Message</button>
                   <button type="button" onClick={() => { setMessageReminderTarget({ type: 'dm', message }); setMessageReminderAt(''); setDmMenuMessageId('') }}><CalendarPlus size={15}/> Create Reminder <ChevronRight size={13}/></button>
                   <button type="button" onClick={() => { setMessageAppsTarget({ type: 'dm', message }); setDmMenuMessageId('') }}><Sparkles size={15}/> Apps <ChevronRight size={13}/></button>
                   <button type="button" onClick={() => { setNotice('Message marked as unread.'); setDmMenuMessageId('') }}><Eye size={15}/> Mark Unread</button>
                   <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(`nexora://dm/${activeDm.public_id || activeDm.id}/message/${message.id}`); setNotice('Message link copied.') } catch { setNotice('Could not copy message link.') } setDmMenuMessageId('') }}><Link size={15}/> Copy Message Link</button>
                   <button type="button" onClick={() => { const spoken = String(message.content || '').replace(/^(GIF:|STICKER:)/, ''); if ('speechSynthesis' in window && spoken) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(spoken)) } else setNotice('Speak Message is not available on this device.'); setDmMenuMessageId('') }}><Volume2 size={15}/> Speak Message</button>
                  <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(message.content); setNotice('Message copied to clipboard') } catch { setNotice('Could not copy message') } setDmMenuMessageId('') }}><Copy size={15}/> Copy Text</button>
                  {!isMine && <button type="button" className="danger" onClick={() => reportDirectMessage(message)}><ShieldAlert size={15}/> Report Message</button>}
                  <div className="nexora-dm-context-divider"/>
                  {isMine && <button type="button" className="danger" onClick={() => { setDmMenuMessageId(''); deleteDmMessage(message) }}><X size={15}/> Delete Message</button>}
                </div>}</div></article>})}{!dmMessages.length && <div className="nexora-dm-empty">{activeDm.status === 'pending' ? 'No message has been sent yet.' : 'This is the beginning of your private conversation.'}</div>}</div>
             {dmTypingUsers.length > 0 && <div className="nexora-typing-indicator">{dmTypingUsers.length === 1 ? `${dmTypingUsers[0].displayName} is typing…` : `${dmTypingUsers.slice(0, 2).map(user => user.displayName).join(', ')} are typing…`}</div>}
            {activeDm.status === 'accepted' ? <div className="nexora-composer-wrap">{dmReplyTo && <div className="nexora-dm-replying-bar"><span>Replying to <strong>{dmReplyTo.sender_id === session.user.id ? 'yourself' : (allMembers.find(member => member.id === dmReplyTo.sender_id)?.display_name || 'Nexora member')}</strong><small>{dmReplyTo.content.startsWith('GIF:') ? 'GIF' : dmReplyTo.content}</small></span><button type="button" onClick={() => setDmReplyTo(null)} aria-label="Cancel reply">×</button></div>}<form className="nexora-dm-composer" onSubmit={sendDirectMessage}><FormattedComposerInput value={dmDraft} onValueChange={handleDmDraftChange} placeholder="Write a private message…" maxLength={4000}/>{renderEmojiGifTools("dm")}<button type="submit" disabled={!dmDraft.trim() || dmBusy}><Send size={17}/></button></form></div> : activeDm.requested_by === session.user.id ? <><form className="nexora-dm-composer" onSubmit={sendDirectMessage}><FormattedComposerInput value={dmDraft} onValueChange={handleDmDraftChange} placeholder={dmMessages.length ? 'Request sent — waiting for acceptance' : 'Write your message request…'} maxLength={4000} disabled={dmMessages.length > 0}/><button type="submit" disabled={!dmDraft.trim() || dmBusy || dmMessages.length > 0}><Send size={17}/></button></form></> : null}
          </> : <div className="nexora-dm-empty"><MessageSquare size={34}/><h2>{dmTab === 'requests' ? 'Message requests' : 'Your private messages'}</h2><p>{dmTab === 'requests' ? 'Messages from people who are not your friends will appear here.' : 'Select a conversation or open a member profile to start chatting.'}</p><button onClick={() => setMainView('friends')}>Find people</button></div>}</div>
        </div>
      </> : <>
        <header className="chat-header"><div className="channel-heading"><Hash size={20}/><strong>{activeChannelName}</strong><span className="header-separator"/><span className="channel-description">A place for good conversations.</span></div><div className="header-actions"><button title="Notifications" onClick={() => setNotice('You are all caught up')}><Bell size={19}/></button><button title="Members" onClick={() => setNotice(`${onlineCount} member${onlineCount === 1 ? '' : 's'} online`)}><Users size={19}/></button><button title="Inbox" onClick={() => setMainView('dm')}><Inbox size={19}/></button><button title="Search" onClick={() => setSearchOpen(v => !v)}><Search size={19}/></button></div></header>
        <div className="messages-area"><div className="channel-welcome"><div className="welcome-hash"><Hash size={28}/></div><h1>Welcome to #{activeChannelName}</h1><p>This is the beginning of this channel. Say hello to your community.</p></div><div className="day-divider"><span>{search ? 'Search results' : 'Messages'}</span></div>{visibleMessages.map(m => { const repliedMessage = m.reply_to_id ? messages.find(item => item.id === m.reply_to_id) : null; return <article id={`channel-message-${m.id}`} className={`message ${m.bot_key ? 'nexora-bot-message' : ''}`} key={m.id} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); const menuWidth = 232; const menuHeight = 570; setChannelMessageMenu({ message: m, x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)), y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)) }) }}><button type="button" className="nexora-message-profile-trigger nexora-member-profile-trigger" onClick={event => openMessageAuthorProfile(m, event)} onContextMenu={event => handleMessageAuthorContextMenu(m, event)} title={`View ${m.bot_key ? 'Nexora Bot' : (m.profiles?.display_name || 'member')}'s profile`}><Avatar name={m.bot_key ? 'Nexora Bot' : (m.profiles?.display_name || 'Nexora user')} url={m.bot_key === 'nexora-bot' ? '/nexora-bot-avatar.svg' : (m.bot_key ? null : m.profiles?.avatar_url)} className={m.user_id === session.user.id ? 'violet' : 'blue'}/></button><div className="message-body"><div className="message-meta"><button type="button" className="nexora-message-author" onClick={event => openMessageAuthorProfile(m, event)} onContextMenu={event => handleMessageAuthorContextMenu(m, event)} style={!m.bot_key && highestRoleForMember(m.user_id) ? { color: highestRoleForMember(m.user_id).color } : undefined} title={`View ${m.bot_key ? 'Nexora Bot' : (m.profiles?.display_name || 'member')}'s profile`} >{m.bot_key ? (communityBots.find(bot => bot.bot_key === m.bot_key)?.name || 'Nexora Bot') : (m.profiles?.display_name || 'Nexora user')}{!m.bot_key && activeCommunity?.owner_id === m.user_id && <Crown size={13} aria-label="Community owner" title="Community owner" style={{ display: 'inline-block', marginLeft: 5, color: '#f5c451', verticalAlign: '-2px' }}/>}</button><time>{new Date(m.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</time><button type="button" className="nexora-channel-reply-action" title="Reply" aria-label={`Reply to ${m.bot_key ? 'Nexora Bot' : (m.profiles?.display_name || 'member')}'s message`} onClick={() => setChannelReplyTo(m)}><MessageSquare size={14}/></button></div>{repliedMessage && <button type="button" className="nexora-message-reply-quote" onClick={() => scrollToChatMessage('channel', repliedMessage.id)}><strong>Replying to {repliedMessage.user_id === session.user.id ? 'yourself' : (repliedMessage.profiles?.display_name || 'Nexora member')}</strong><span>{repliedMessage.content.startsWith('GIF:') ? 'GIF' : repliedMessage.content}</span></button>}{channelEditingId === m.id ? <div className="nexora-dm-edit-box"><input autoFocus value={channelEditDraft} maxLength={4000} onChange={event => setChannelEditDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveChannelMessageEdit(m) } if (event.key === 'Escape') { setChannelEditingId(''); setChannelEditDraft('') } }}/><button type="button" onClick={() => saveChannelMessageEdit(m)} disabled={!channelEditDraft.trim()}>Save</button><button type="button" className="secondary" onClick={() => { setChannelEditingId(''); setChannelEditDraft('') }}>Cancel</button></div> : <div className="nexora-rendered-message">{renderMessageContent(m.content)}</div>}{renderReactions(m.id, 'channel')}</div>{channelMessageMenu?.message.id === m.id && <div className="nexora-member-context-dismiss" onMouseDown={event => { if (event.target === event.currentTarget) setChannelMessageMenu(null) }} onContextMenu={event => { event.preventDefault(); setChannelMessageMenu(null) }}><div className="nexora-dm-action-menu nexora-message-action-menu" style={{ left: `${channelMessageMenu.x}px`, top: `${channelMessageMenu.y}px` }} role="menu" aria-label="Message actions" onMouseDown={event => event.stopPropagation()} onContextMenu={event => event.preventDefault()}><div className="nexora-dm-context-reactions">{['✅','❤️','☑️','😂'].map(emoji => <button type="button" key={emoji} title={`React with ${emoji}`} onClick={() => { toggleReaction(m.id, emoji, 'channel'); setChannelMessageMenu(null) }}>{emoji}</button>)}<button type="button" title="More reactions" onClick={() => { setEmojiPicker(`channel:${m.id}`); setChannelMessageMenu(null) }}>＋</button></div><div className="nexora-dm-context-divider"/><button type="button" role="menuitem" onClick={() => { setEmojiPicker(`channel:${m.id}`); setChannelMessageMenu(null) }}><Smile size={15}/> Add Reaction <ChevronRight size={13}/></button>{m.user_id === session.user.id && !m.bot_key && <button type="button" role="menuitem" onClick={() => { setChannelEditingId(m.id); setChannelEditDraft(m.content.startsWith('GIF:') ? '' : m.content); setChannelMessageMenu(null) }}><Pencil size={15}/> Edit Message</button>}<button type="button" role="menuitem" onClick={() => { setChannelReplyTo(m); setChannelMessageMenu(null) }}><MessageSquare size={15}/> Reply</button><button type="button" role="menuitem" onClick={() => { setNotice('Forwarding messages is coming soon.'); setChannelMessageMenu(null) }}><ArrowLeft size={15}/> Forward</button><button type="button" role="menuitem" onClick={() => { setNotice('Threads are coming soon.'); setChannelMessageMenu(null) }}><MessageSquare size={15}/> Create Thread</button><div className="nexora-dm-context-divider"/><button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(m.content); setNotice('Message copied to clipboard.') } catch { setNotice('Could not copy message.') } setChannelMessageMenu(null) }}><Copy size={15}/> Copy Text</button><button type="button" role="menuitem" onClick={() => { setNotice('Server message pinning is coming soon.'); setChannelMessageMenu(null) }}><Pin size={15}/> Pin Message</button><button type="button" role="menuitem" onClick={() => { setNotice('Message bookmarks are coming soon.'); setChannelMessageMenu(null) }}><Star size={15}/> Bookmark Message</button><button type="button" role="menuitem" onClick={() => { setMessageReminderTarget({ type: 'channel', message: m }); setMessageReminderAt(''); setChannelMessageMenu(null) }}><CalendarPlus size={15}/> Create Reminder <ChevronRight size={13}/></button><button type="button" role="menuitem" onClick={() => { setMessageAppsTarget({ type: 'channel', message: m }); setChannelMessageMenu(null) }}><Sparkles size={15}/> Apps <ChevronRight size={13}/></button><button type="button" role="menuitem" onClick={() => { setNotice('Message marked as unread.'); setChannelMessageMenu(null) }}><Eye size={15}/> Mark Unread</button><button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(`nexora://channel/${activeChannel}/message/${m.id}`); setNotice('Message link copied.') } catch { setNotice('Could not copy message link.') } setChannelMessageMenu(null) }}><Link size={15}/> Copy Message Link</button><button type="button" role="menuitem" onClick={() => speakChatMessage(m)}><Volume2 size={15}/> Speak Message</button>{m.user_id === session.user.id && !m.bot_key && <><div className="nexora-dm-context-divider"/><button type="button" role="menuitem" className="danger" onClick={() => { setChannelMessageMenu(null); deleteChannelMessage(m) }}><X size={15}/> Delete Message</button></>}</div></div>}</article>})}{!visibleMessages.length && <div className="empty-messages">{search ? 'No messages match your search.' : 'No messages yet. Start the conversation!'}</div>}</div>
        {channelTypingUsers.length > 0 && <div className="nexora-typing-indicator">{channelTypingUsers.length === 1 ? `${channelTypingUsers[0].displayName} is typing…` : `${channelTypingUsers.slice(0, 2).map(user => user.displayName).join(', ')} are typing…`}</div>}
        <div className="nexora-composer-wrap">{channelReplyTo && <div className="nexora-channel-replying-bar"><span>Replying to <strong>{channelReplyTo.user_id === session.user.id ? 'yourself' : (channelReplyTo.profiles?.display_name || 'Nexora member')}</strong><small>{channelReplyTo.content.startsWith('GIF:') ? 'GIF' : channelReplyTo.content}</small></span><button type="button" onClick={() => setChannelReplyTo(null)} aria-label="Cancel reply">×</button></div>}<form className="composer" onSubmit={sendMessage}><button type="button" title="Attachments coming soon" onClick={() => setNotice('File attachments are coming soon')}><Plus size={20}/></button><FormattedComposerInput value={draft} onValueChange={handleChannelDraftChange} placeholder={activeChannel ? `Message #${activeChannelName}` : 'Select a channel first'} disabled={!activeChannel} mentionMembers={communityRoster} enableSlashCommands serverBots={communityBots}/>{renderEmojiGifTools("channel")}<button className="send-button" type="submit" disabled={!activeChannel || busy}><Send size={17}/></button></form></div><div className="composer-hint">Connected to Nexora · Messages sync for signed-in members</div>
      </>}
    </section>
    {homeMode && mainView === 'friends' && <aside className="member-sidebar nexora-member-activity-sidebar">
      <section className="nexora-home-side-section">
        <h3>ACTIVE NOW</h3>
        {friends.filter(id => onlineIds.has(id)).map(id => {
          const member = allMembers.find(item => item.id === id);
          if (!member) return null;
          return (
            <button type="button" className="nexora-active-friend" key={id} onClick={() => openDirectMessage(id)}>
              <span className="nexora-active-avatar"><Avatar name={getFriendDisplayName(member, 'Nexora user')} url={member.avatar_url}/><i/></span>
              <span className="nexora-active-copy"><strong>{getFriendDisplayName(member, 'Nexora user')}</strong><small>{onlineMembers.find(presence => presence.user_id === id)?.game_activity?.name ? `Playing ${onlineMembers.find(presence => presence.user_id === id).game_activity.name}` : 'Online'}</small></span>
              <MessageSquare size={16}/>
            </button>
          );
        })}
        {!friends.some(id => onlineIds.has(id)) && (
          <div className="nexora-home-side-empty">
            <Users size={25}/>
            <strong>It's quiet for now</strong>
            <span>When your friends are online, you'll see them here.</span>
          </div>
        )}
      </section>
      <section className="nexora-home-side-section nexora-activity-section">
        <h3>ACTIVITY</h3>
        {friends.filter(id => onlineIds.has(id)).map(id => {
          const member = allMembers.find(item => item.id === id);
          if (!member) return null;
          return (
            <div className="nexora-activity-card" key={id}>
              <Avatar name={getFriendDisplayName(member, 'Nexora user')} url={member.avatar_url}/>
              <div><strong>{getFriendDisplayName(member, 'Nexora user')}</strong><small>{onlineMembers.find(presence => presence.user_id === id)?.game_activity?.name ? `Playing ${onlineMembers.find(presence => presence.user_id === id).game_activity.name}` : (member.custom_status?.trim() || 'Exploring Nexora')}</small></div>
              <span className="nexora-activity-live">LIVE</span>
            </div>
          );
        })}
        {!friends.some(id => onlineIds.has(id)) && (
          <div className="nexora-home-side-empty activity-empty">
            <Activity size={25}/>
            <strong>No activity yet</strong>
            <span>Friends' current activity and status updates will appear here.</span>
          </div>
        )}
      </section>
    </aside>}
    {!homeMode && ['channels', 'voice-room'].includes(mainView) && <aside className="member-sidebar nexora-server-member-sidebar">
      <div className="nexora-server-roster-heading">
        <div><h3>MEMBERS</h3><span>{communityRoster.length + communityBots.length} total</span></div>
        <span className="nexora-server-roster-online-count"><i/>{onlineList.length} online</span>
      </div>
      <label className="nexora-server-roster-search">
        <Search size={14}/>
        <input value={serverRosterSearch} onChange={event => setServerRosterSearch(event.target.value)} placeholder="Find a member…" aria-label="Search server members"/>
        {serverRosterSearch && <button type="button" onClick={() => setServerRosterSearch('')} aria-label="Clear member search"><X size={13}/></button>}
      </label>
      {[
        { key: 'online', title: 'ONLINE', members: onlineList },
        { key: 'offline', title: 'OFFLINE', members: offlineList }
      ].map(statusGroup => {
        const filteredMembers = statusGroup.members
          .filter(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase()))
          .sort((a, b) => (a.display_name || '').localeCompare(b.display_name || ''));
        if (!filteredMembers.length) return null;

        const roleBuckets = new Map();
        filteredMembers.forEach(member => {
          const assignedRoles = communityRoles
            .filter(role => (communityRoleAssignments[member.id] || []).includes(role.id))
            .sort((a, b) => (Number(b.position) || 0) - (Number(a.position) || 0));
          // Server ownership grants permissions, not an automatic visible role.
          // Owners appear in Members until they explicitly assign themselves a role.
          const primaryRole = assignedRoles[0] || { id: '__members__', name: 'Members', color: '#aeb3c2', position: -999999, isDefault: true };
          if (!roleBuckets.has(primaryRole.id)) roleBuckets.set(primaryRole.id, { role: primaryRole, members: [] });
          roleBuckets.get(primaryRole.id).members.push({ member });
        });

        const sortedRoleBuckets = Array.from(roleBuckets.values()).sort((a, b) =>
          (Number(b.role.position) || 0) - (Number(a.role.position) || 0) || a.role.name.localeCompare(b.role.name)
        );

        return <section className="nexora-server-roster-status-group" key={statusGroup.key}>
          <h4 className="nexora-server-roster-status-heading">{statusGroup.title} — {filteredMembers.length}</h4>
          {sortedRoleBuckets.map(bucket => <div className="nexora-server-roster-role-group" key={`${statusGroup.key}-${bucket.role.id}`}>
            {statusGroup.key === 'online' && <h5 style={{ '--roster-role-color': bucket.role.color || '#aeb3c2' }}>
              <span>{bucket.role.name}</span><small>{bucket.members.length}</small>
            </h5>}
            {bucket.members.map(({ member }) => <button
              type="button"
              className="nexora-server-roster-member"
              key={member.id}
              onClick={event => openMemberProfilePreview(member, event)}
              onContextMenu={event => openMemberContextMenu(member, event, true)}
              title={`View ${member.display_name || 'member'}'s profile · right-click for server moderation`}
            >
              <span className="nexora-server-roster-avatar">
                <Avatar name={member.display_name || 'Nexora user'} url={member.avatar_url}/>
                <i className={`is-${getMemberPresenceStatus(member.id)}`}/>
              </span>
              <span className="nexora-server-roster-identity">
                <strong style={bucket.role.isDefault ? undefined : { color: bucket.role.color || '#aeb3c2' }}>
                  {getProfileServerTag(member) && <button type="button" className="nexora-profile-server-tag-chip" onClick={event => { event.stopPropagation(); setProfileServerTagPreview(getProfileServerTag(member)) }} title="View server tag">{(() => { const tag = getProfileServerTag(member); return <><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === tag.server_tag_icon_url) ? tag.server_tag_icon_url : 'nova'} size={12}/>{tag.server_tag}</> })()}</button>} {member.display_name || 'Nexora user'}{member.id === session.user.id ? ' (You)' : ''}
                </strong>
                {statusGroup.key === 'online' && onlineMembers.find(presence => presence.user_id === member.id)?.game_activity?.name && <small className="nexora-roster-game-activity">Playing {onlineMembers.find(presence => presence.user_id === member.id).game_activity.name}</small>}
              </span>
            </button>)}
          </div>)}
        </section>;
      })}
      {communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase())).length > 0 && <section className="nexora-server-roster-status-group nexora-server-roster-bots">
        <h4 className="nexora-server-roster-status-heading">BOTS — {communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase())).length}</h4>
        <div className="nexora-server-roster-role-group">
          {communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase())).map(bot => <button type="button" className="nexora-server-roster-member nexora-server-roster-bot" key={bot.bot_key} onClick={() => setSelectedBotProfile(bot)} title={`View ${bot.name} bot profile`}>
            <span className="nexora-server-roster-avatar"><span className={`nexora-server-bot-avatar ${bot.avatar_style || 'assistant'}`}>{bot.avatar_style === 'music' ? <Music2 size={17}/> : <Bot size={17}/>}</span><i className="is-online"/></span>
            <span className="nexora-server-roster-identity"><strong>{bot.name || bot.bot_key} <em className="nexora-bot-badge">BOT</em></strong><small>Official Nexora bot</small></span>
          </button>)}
        </div>
      </section>}
      {communityRoster.filter(member => `${member.display_name || ''} ${member.user_tag || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase())).length === 0 && communityBots.filter(bot => `${bot.name || ''} ${bot.bot_key || ''}`.toLowerCase().includes(serverRosterSearch.trim().toLowerCase())).length === 0 && <div className="nexora-server-roster-empty"><Users size={22}/><span>{serverRosterSearch ? 'No members or bots match your search.' : 'No members in this server yet.'}</span></div>}
    </aside>}
    {dmPopupProfile && mainView === 'dm' && activeDm && (
      <div className="nexora-dm-member-preview-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) { setDmPopupProfile(null); setDmPopupAnchor(null); } }}>
        <section className={`nexora-dm-member-preview profile-theme-${platformFeatureFlags.premium_cosmetics === false ? 'default' : dmPopupProfile.profile_theme || 'default'} profile-effect-${platformFeatureFlags.premium_cosmetics === false ? 'none' : dmPopupProfile.profile_effect || 'none'} profile-background-${platformFeatureFlags.premium_cosmetics === false ? 'none' : dmPopupProfile.profile_showcase?.animated_background || 'none'}`} style={dmPopupAnchor ? { top: `${dmPopupAnchor.top}px`, left: `${dmPopupAnchor.left}px` } : undefined} role="dialog" aria-label="Member profile preview">
          <button type="button" className="nexora-profile-close" aria-label="Close profile" onClick={() => { setDmPopupProfile(null); setDmPopupAnchor(null); }}><X size={18}/></button>
          <div className={`nexora-profile-banner ${dmPopupProfile.banner_url ? 'has-custom-banner' : ''}`} style={dmPopupProfile.banner_url ? { backgroundImage: `url("${dmPopupProfile.banner_url}")`, backgroundPosition: `${dmPopupProfile.banner_position_x ?? 50}% ${dmPopupProfile.banner_position_y ?? 50}%`, backgroundSize: `${Number(dmPopupProfile.banner_zoom ?? 1) * 100}% auto` } : undefined}>{!dmPopupProfile.banner_url && <span className="nexora-profile-brand">NEXORA</span>}</div>
          <div className="nexora-dm-member-preview-main">
            <Avatar name={dmPopupProfile.display_name || 'Nexora member'} url={dmPopupProfile.avatar_url} className="nexora-dm-member-preview-avatar"/>
            <h2>{dmPopupProfile.display_name || 'Nexora member'}</h2>
            <p className="nexora-dm-member-preview-tag">{userTagLabel(dmPopupProfile.user_tag)} · Nexora member</p>
            {dmPopupProfile.about_me && <section><strong>ABOUT ME</strong><p>{dmPopupProfile.about_me}</p></section>}
            <section><strong>STATUS</strong><p><i className={`nexora-dm-preview-status is-${getMemberPresenceStatus(dmPopupProfile.id)}`}/>{getMemberPresenceStatus(dmPopupProfile.id)}</p></section>
          </div>
        </section>
      </div>
    )}
    {selectedProfile && (
      <div className={`nexora-profile-backdrop ${selectedProfileAnchor ? 'nexora-profile-popout-backdrop' : ''} ${isDmDockedProfile ? 'nexora-dm-docked-profile-backdrop' : ''}`} onMouseDown={event => {
        if (event.target === event.currentTarget) closeSelectedProfilePreview()
      }}>
        <section
          className={`nexora-profile-card profile-theme-${platformFeatureFlags.premium_cosmetics === false ? 'default' : selectedProfile.profile_theme || 'default'} profile-effect-${platformFeatureFlags.premium_cosmetics === false ? 'none' : selectedProfile.profile_effect || 'none'} profile-background-${platformFeatureFlags.premium_cosmetics === false ? 'none' : selectedProfile.profile_showcase?.animated_background || 'none'} ${selectedProfileAnchor ? 'nexora-profile-popout-card' : ''} ${isDmDockedProfile ? 'nexora-dm-docked-profile-card' : ''}`}
          style={{ '--nexora-profile-accent': platformFeatureFlags.premium_cosmetics === false ? '#8b7cff' : selectedProfile.profile_showcase?.accent_color || '#8b7cff', ...(selectedProfileAnchor ? { top: `${selectedProfileAnchor.top}px`, left: `${selectedProfileAnchor.left}px` } : {}) }}
          role="dialog" aria-modal="true" aria-label="Member profile"
          onContextMenu={event => { if (selectedProfile.id !== session.user.id) openMemberContextMenu(selectedProfile, event) }}>
          {!isDmDockedProfile && (
            <button type="button" className="nexora-profile-close" onClick={closeSelectedProfilePreview} aria-label="Close profile">
              <X size={18}/>
            </button>
          )}
          <div className={`nexora-profile-banner ${selectedProfile.banner_url ? 'has-custom-banner' : ''}`} style={selectedProfile.banner_url ? { backgroundImage: `url("${selectedProfile.banner_url}")`, backgroundPosition: `${selectedProfile.banner_position_x ?? 50}% ${selectedProfile.banner_position_y ?? 50}%`, backgroundSize: `${Number(selectedProfile.banner_zoom ?? 1) * 100}% auto` } : undefined}>
            <div className="nexora-profile-banner-glow"/>
            {!selectedProfile.banner_url && <span className="nexora-profile-brand">NEXORA</span>}
            {selectedProfile.id !== session.user.id && (() => {
              const outgoingRequest = friendRequests.find(request => request.user_id === session.user.id && request.friend_id === selectedProfile.id)
              const incomingRequest = friendRequests.find(request => request.user_id === selectedProfile.id && request.friend_id === session.user.id)
              const alreadyFriends = friends.includes(selectedProfile.id)
              if (alreadyFriends || outgoingRequest) return null
              return <button type="button" className="nexora-profile-banner-add"
                onClick={() => incomingRequest ? respondFriendRequest(incomingRequest.id, 'accepted') : sendFriendRequest(selectedProfile.id)}
                title={incomingRequest ? 'Accept friend request' : 'Add friend'}
                aria-label={incomingRequest ? 'Accept friend request' : 'Add friend'}><UserPlus size={19}/></button>
            })()}
          </div>
          <div className="nexora-profile-main">
            <div className="nexora-profile-avatar-wrap">
              <Avatar
                name={selectedProfile.display_name || 'Nexora user'}
                url={selectedProfile.avatar_url}
                className="nexora-profile-avatar"
                decoration={platformFeatureFlags.premium_cosmetics === false ? 'none' : selectedProfile.avatar_decoration}
              />
              <span className={`nexora-profile-status is-${getMemberPresenceStatus(selectedProfile.id)}`}/>
            </div>
            <div className="nexora-profile-identity">
              <h2 style={selectedProfileServerContext && highestRoleForMember(selectedProfile.id) ? { color: highestRoleForMember(selectedProfile.id).color } : undefined}>{getProfileServerTag(selectedProfile) && <button type="button" className="nexora-profile-server-tag-chip" onClick={() => setProfileServerTagPreview(getProfileServerTag(selectedProfile))} title="View server tag">{(() => { const tag = getProfileServerTag(selectedProfile); return <><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === tag.server_tag_icon_url) ? tag.server_tag_icon_url : 'nova'} size={14}/>{tag.server_tag}</> })()}</button>} {selectedProfile.display_name || 'Nexora user'}</h2>
              <p className="nexora-profile-user-tag">{renderMemberBadge(selectedProfile.id)}{userTagLabel(selectedProfile.user_tag)} · {selectedProfile.id === session.user.id ? session.user.email : 'Nexora member'}</p>
            {(() => { const progress = memberProgress.xp[selectedProfile.id] || { xp: 0, level: 1 }; const level = Math.max(1, Number(progress.level) || 1); const xp = Number(progress.xp) || 0; const levelStart = 100 * (level - 1) ** 2; const nextLevel = 100 * level ** 2; const percent = Math.max(0, Math.min(100, ((xp - levelStart) / Math.max(1, nextLevel - levelStart)) * 100)); return <div className="nexora-profile-xp-progress"><div><strong>LEVEL {level}</strong><span>{xp.toLocaleString()} XP</span></div><i><span style={{ width: `${percent}%` }}/></i><small>{Math.max(0, nextLevel - xp).toLocaleString()} XP to level {level + 1}</small></div> })()}
            </div>
            <div className="nexora-profile-divider"/>
            {selectedProfile.id !== session.user.id && (
              <div className="nexora-profile-section nexora-profile-mutual-section">
                <h3>MUTUAL SERVERS</h3>
                {mutualProfileCommunitiesLoading ? (
                  <p className="nexora-profile-roles-empty">Finding shared servers…</p>
                ) : mutualProfileCommunities.length > 0 ? (
                  <div className="nexora-profile-mutual-servers">
                    {mutualProfileCommunities.map(community => (
                      <span className="nexora-profile-mutual-server" key={community.id}>
                        {community.icon_url
                          ? <img src={community.icon_url} alt="" />
                          : <span className="nexora-profile-mutual-server-fallback">{initials(community.name)}</span>}
                        <span>{community.name}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="nexora-profile-roles-empty">No shared servers yet</p>
                )}
              </div>
            )}
            {activeCommunity && communityMemberIds.includes(selectedProfile.id) && (
              <div className="nexora-profile-section nexora-profile-roles-section">
                <div className="nexora-profile-roles-heading">
                  <h3>COMMUNITY ROLES</h3>
                  {canManageMemberRoleAssignments(selectedProfile.id) && (
                    <button type="button" className="nexora-profile-add-role" onClick={() => setProfileRolePickerOpen(open => !open)} disabled={profileRolesLoading || profileRoleSaving} title="Add or remove roles">
                      <Plus size={15}/><span>Add role</span>
                    </button>
                  )}
                </div>
                {profileRolesLoading ? <p className="nexora-profile-roles-empty">Loading roles…</p> : (
                  <div className="nexora-profile-role-badges">
                    {communityRoles.filter(role => selectedProfileRoleIds.includes(role.id)).map(role => {
                      const canRemoveThisRole = canManageMemberRoleAssignments(selectedProfile.id) && canManageSpecificCommunityRole(role)
                      return (
                        <span className={`nexora-profile-role-badge ${canRemoveThisRole ? 'removable' : ''}`} key={role.id} style={{ '--profile-role-color': role.color }}>
                          <span>{role.name}</span>
                          {canRemoveThisRole && (
                            <button
                              type="button"
                              className="nexora-profile-role-remove"
                              title={`Remove ${role.name} role`}
                              aria-label={`Remove ${role.name} role from ${selectedProfile.display_name || 'member'}`}
                              onClick={() => toggleProfileRole(role)}
                              disabled={profileRoleSaving}
                            ><X size={12}/></button>
                          )}
                        </span>
                      )
                    })}
                    {!communityRoles.some(role => selectedProfileRoleIds.includes(role.id)) && <span className="nexora-profile-roles-empty">No custom roles assigned</span>}
                  </div>
                )}
                {profileRolePickerOpen && canManageMemberRoleAssignments(selectedProfile.id) && (
                  <div className="nexora-profile-role-picker">
                    <div className="nexora-profile-role-picker-title">Assign roles to {selectedProfile.id === activeCommunity.owner_id ? 'yourself' : (selectedProfile.display_name || 'this member')}</div>
                    {communityRoles.filter(role => canManageSpecificCommunityRole(role)).length ? communityRoles.filter(role => canManageSpecificCommunityRole(role)).map(role => {
                      const assigned = selectedProfileRoleIds.includes(role.id)
                      return <button type="button" key={role.id} className={`nexora-profile-role-option ${assigned ? 'assigned' : ''}`} onClick={() => toggleProfileRole(role)} disabled={profileRoleSaving}>
                        <span className="nexora-profile-role-option-dot" style={{ backgroundColor: role.color }}/>
                        <span>{role.name}</span>
                        {assigned ? <Check size={15}/> : <Plus size={15}/>}
                      </button>
                    }) : <p className="nexora-profile-roles-empty">Create a role in Server Settings → Roles first.</p>}
                  </div>
                )}
              </div>
            )}
            {(selectedProfile.profile_showcase?.section_order || ['about', 'games', 'activities']).map(section => {
              if (section === 'about') return <div className="nexora-profile-section" key="about"><h3>ABOUT ME</h3><p className="nexora-profile-about">{selectedProfile.about_me || 'Part of the Nexora community.'}</p></div>
              if (section === 'games' && (selectedProfile.profile_showcase?.games || []).length > 0) return <div className="nexora-profile-section" key="games"><h3>FAVORITE GAMES</h3><div className="nexora-profile-game-grid">{selectedProfile.profile_showcase?.featured_game && selectedProfile.profile_showcase.games.includes(selectedProfile.profile_showcase.featured_game) && <ProfileGameCard game={selectedProfile.profile_showcase.featured_game} featured/>}{selectedProfile.profile_showcase.games.filter(game => game !== selectedProfile.profile_showcase?.featured_game).map(game => <ProfileGameCard key={game} game={game}/>)}</div></div>
              if (section === 'activities' && (selectedProfile.profile_showcase?.activities || []).length > 0) return <div className="nexora-profile-section" key="activities"><h3>FAVORITE ACTIVITIES</h3><div className="nexora-profile-showcase-tags">{selectedProfile.profile_showcase.activities.map(activity => <span key={activity}>{activity}</span>)}</div></div>
              return null
            })}
            {onlineMembers.find(member => member.user_id === selectedProfile.id)?.game_activity?.name && <div className="nexora-profile-section nexora-game-activity">
              <h3>PLAYING NOW</h3>
              <GameActivityCard activity={onlineMembers.find(member => member.user_id === selectedProfile.id).game_activity}/>
            </div>}
            {selectedProfile.custom_status && <div className="nexora-profile-section">
              <h3>CUSTOM STATUS</h3>
              <p className="nexora-profile-about nexora-profile-custom-status">{selectedProfile.profile_showcase?.custom_status_emoji && <span className="nexora-custom-status-emoji">{selectedProfile.profile_showcase.custom_status_emoji}</span>}{selectedProfile.custom_status}</p>
            </div>}
            <div className="nexora-profile-section">
              <h3>STATUS</h3>
              <div className="nexora-profile-status-line">
                <span className={`nexora-status-dot ${onlineIds.has(selectedProfile.id) ? 'is-online' : 'is-offline'}`}/>
                {onlineIds.has(selectedProfile.id) ? 'Online' : 'Offline'}
              </div>
              {selectedProfile.id !== session.user.id && (
                <form className="nexora-profile-message-composer" onSubmit={sendProfilePreviewMessage}>
                  <input
                    type="text"
                    value={profileDmDraft}
                    onChange={event => setProfileDmDraft(event.target.value)}
                    placeholder={friends.includes(selectedProfile.id) ? `Message ${selectedProfile.display_name || 'this member'}` : 'Send a message request…'}
                    aria-label="Write a direct message"
                    maxLength={4000}
                    disabled={profileDmBusy}
                  />
                  <button type="submit" disabled={!profileDmDraft.trim() || profileDmBusy} aria-label="Send message" title="Send message">
                    {profileDmBusy ? <span className="nexora-profile-send-loading"/> : <MessageSquare size={17}/>}
                  </button>
                </form>
              )}
              {selectedProfile.id !== session.user.id && <div className="nexora-profile-note">
                {selectedProfileNoteEditing ? (
                  <form className="nexora-profile-note-editor" onSubmit={event => { event.preventDefault(); saveSelectedProfileNote() }}>
                    <textarea
                      autoFocus
                      value={selectedProfileNoteDraft}
                      onChange={event => setSelectedProfileNoteDraft(event.target.value.slice(0, 1000))}
                      placeholder="Click to add a note"
                      maxLength={1000}
                      rows={3}
                      aria-label="Private note about this member"
                      disabled={selectedProfileNoteSaving || selectedProfileNoteLoading}
                    />
                    <div className="nexora-profile-note-editor-footer">
                      <span>Only you can see this note</span>
                      <div>
                        <button type="button" className="secondary" onClick={() => { setSelectedProfileNoteDraft(selectedProfileNote); setSelectedProfileNoteEditing(false) }} disabled={selectedProfileNoteSaving}>Cancel</button>
                        <button type="submit" disabled={selectedProfileNoteSaving || selectedProfileNoteLoading}>{selectedProfileNoteSaving ? 'Saving…' : 'Save'}</button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <button type="button" className="nexora-profile-note-display" onClick={() => { setSelectedProfileNoteDraft(selectedProfileNote); setSelectedProfileNoteEditing(true) }} disabled={selectedProfileNoteLoading}>
                    <span className="nexora-profile-note-label">NOTE <Pencil size={12}/></span>
                    <span className={selectedProfileNote ? 'has-note' : 'is-empty'}>{selectedProfileNoteLoading ? 'Loading note…' : (selectedProfileNote || 'Click to add a note')}</span>
                  </button>
                )}
              </div>}
            </div>
          </div>
        </section>
      </div>
    )}
    {messageReminderTarget && <div className="nexora-profile-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !messageReminderSaving) setMessageReminderTarget(null) }}>
      <section className="nexora-bot-profile-card nexora-message-reminder-modal" role="dialog" aria-modal="true" aria-label="Create message reminder">
        <button type="button" className="nexora-profile-close" onClick={() => setMessageReminderTarget(null)} aria-label="Close reminder">×</button>
        <h2>Create Reminder</h2><p>Get a reminder about this message.</p>
        <label htmlFor="nexora-message-reminder-time">REMIND ME AT</label>
        <input id="nexora-message-reminder-time" type="datetime-local" value={messageReminderAt} min={new Date(Date.now() + 60000).toISOString().slice(0,16)} onChange={event => setMessageReminderAt(event.target.value)}/>
        <div className="nexora-friend-nickname-actions"><button type="button" className="secondary" disabled={messageReminderSaving} onClick={() => setMessageReminderTarget(null)}>Cancel</button><button type="button" disabled={!messageReminderAt || messageReminderSaving} onClick={saveMessageReminder}>{messageReminderSaving ? 'Saving…' : 'Create Reminder'}</button></div>
      </section>
    </div>}
    {messageAppsTarget && <div className="nexora-profile-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMessageAppsTarget(null) }}>
      <section className="nexora-bot-profile-card" role="dialog" aria-modal="true" aria-label="Message apps">
        <button type="button" className="nexora-profile-close" onClick={() => setMessageAppsTarget(null)} aria-label="Close apps">×</button>
        <h2>Apps</h2><p>Apps available in this community.</p>
        {communityBots.length ? communityBots.map(bot => <button type="button" className="nexora-message-app-option" key={bot.bot_key} onClick={() => { setMessageAppsTarget(null); setSelectedBotProfile(bot) }}><span className={`nexora-server-bot-avatar ${bot.avatar_style || 'assistant'}`}>{bot.avatar_style === 'music' ? <Music2 size={20}/> : <Bot size={20}/>}</span><span><strong>{bot.name}</strong><small>{bot.description || 'Community app'}</small></span><ChevronRight size={16}/></button>) : <p>No community apps are installed yet. Add Nexora bots from Server Settings → Bots.</p>}
      </section>
    </div>}
    {appDirectoryOpen && <div className="nexora-profile-backdrop nexora-app-directory-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setAppDirectoryOpen(false) }}>
      <section className="nexora-app-directory" role="dialog" aria-modal="true" aria-labelledby="nexora-app-directory-title">
        <header className="nexora-app-directory-header">
          <div><span className="nexora-app-directory-eyebrow">NEXORA APPS</span><h2 id="nexora-app-directory-title">App Directory</h2><p>Discover apps and add useful tools to your server.</p></div>
          <button type="button" className="nexora-profile-close" onClick={() => setAppDirectoryOpen(false)} aria-label="Close App Directory"><X size={18}/></button>
        </header>
        <div className="nexora-app-directory-toolbar">
          <label><Search size={16}/><input value={appDirectorySearch} onChange={event => setAppDirectorySearch(event.target.value)} placeholder="Search apps…" /></label>
          <div className="nexora-app-directory-filters">
            <button type="button" className={appDirectoryCategory === 'all' ? 'active' : ''} onClick={() => setAppDirectoryCategory('all')}>All apps</button>
            <button type="button" className={appDirectoryCategory === 'music' ? 'active' : ''} onClick={() => setAppDirectoryCategory('music')}>Music</button>
            <button type="button" className={appDirectoryCategory === 'utility' ? 'active' : ''} onClick={() => setAppDirectoryCategory('utility')}>Utility</button>
          </div>
        </div>
        <div className="nexora-app-directory-list">
          {appDirectoryLoading ? <div className="nexora-app-directory-empty">Loading apps…</div> : appDirectoryCatalog
            .filter(bot => {
              const matchesSearch = `${bot.name || ''} ${bot.description || ''} ${bot.bot_key || ''}`.toLowerCase().includes(appDirectorySearch.trim().toLowerCase())
              const category = bot.avatar_style === 'music' ? 'music' : 'utility'
              return matchesSearch && (appDirectoryCategory === 'all' || appDirectoryCategory === category)
            })
            .map(bot => {
              const installed = communityBots.some(item => item.bot_key === bot.bot_key)
              const canInstall = Boolean(activeCommunity && (activeCommunity.owner_id === session?.user?.id || userRole === 'owner' || userRole === 'admin'))
              return <article className="nexora-app-directory-card" key={bot.bot_key}>
                <button type="button" className={`nexora-app-directory-icon ${bot.avatar_style || 'assistant'}`} onClick={() => { setAppDirectoryOpen(false); setSelectedBotProfile(bot) }} aria-label={`View ${bot.name}`}>
                  {bot.avatar_style === 'music' ? <Music2 size={26}/> : <Bot size={26}/>}
                </button>
                <div className="nexora-app-directory-copy">
                  <div className="nexora-app-directory-name">{bot.name} {bot.is_official && <em>OFFICIAL</em>}</div>
                  <p>{bot.description || 'A Nexora community app.'}</p>
                  <small>{Array.isArray(bot.commands) ? bot.commands.length : 0} commands · {bot.avatar_style === 'music' ? 'Music' : 'Utility'}</small>
                </div>
                <div className="nexora-app-directory-actions">
                  {installed
                    ? <button type="button" className="nexora-app-installed-action" disabled={botInstallBusy === bot.bot_key || !canInstall} onClick={() => uninstallCommunityBot(bot.bot_key)}>{botInstallBusy === bot.bot_key ? 'Working…' : '✓ Added · Remove'}</button>
                    : <button type="button" disabled={!canInstall || botInstallBusy === bot.bot_key} onClick={() => installCommunityBot(bot.bot_key)}>{botInstallBusy === bot.bot_key ? 'Adding…' : 'Add to server'}</button>}
                  <button type="button" className="nexora-app-details" onClick={() => { setAppDirectoryOpen(false); setSelectedBotProfile(bot) }}>Details</button>
                </div>
              </article>
            })}
          {!appDirectoryLoading && appDirectoryCatalog.filter(bot => `${bot.name || ''} ${bot.description || ''} ${bot.bot_key || ''}`.toLowerCase().includes(appDirectorySearch.trim().toLowerCase()) && (appDirectoryCategory === 'all' || (appDirectoryCategory === 'music' ? bot.avatar_style === 'music' : bot.avatar_style !== 'music'))).length === 0 && <div className="nexora-app-directory-empty">No apps match your search.</div>}
        </div>
        <footer className="nexora-app-directory-footer">{activeCommunity ? <>Adding apps to <strong>{activeCommunity.name}</strong>. Only server managers can install apps.</> : 'Open a server first to install apps.'}</footer>
      </section>
    </div>}
    {selectedBotProfile && (
      <div className="nexora-profile-backdrop nexora-bot-profile-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedBotProfile(null) }}>
        <section className="nexora-bot-profile-card" role="dialog" aria-modal="true" aria-label={`${selectedBotProfile.name} bot profile`}>
          <button type="button" className="nexora-profile-close" onClick={() => setSelectedBotProfile(null)} aria-label="Close bot profile"><X size={18}/></button>
          <div className={`nexora-bot-profile-banner ${selectedBotProfile.bot_key === "nexora-music" ? "is-music" : "is-assistant"}`} aria-hidden="true"/>
          <div className="nexora-bot-profile-main">
            <span className={`nexora-bot-profile-avatar ${selectedBotProfile.avatar_style || 'assistant'}`}>{selectedBotProfile.bot_key === 'nexora-bot' ? <img src="/nexora-bot-avatar.svg" alt="Nexora Bot avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}/> : (selectedBotProfile.avatar_style === 'music' ? <Music2 size={30}/> : <Bot size={30}/>)}</span>
            <h2>{selectedBotProfile.name} <em className="nexora-bot-badge">BOT</em></h2>
            <p className="nexora-bot-profile-tag">Official Nexora bot · Added to {activeCommunity?.name || 'this server'}</p>{selectedBotProfile.is_enabled === false && <p className="nexora-bot-profile-disabled">This bot is temporarily disabled by Nexora administrators.</p>}
            <section><h3>ABOUT</h3><p>{selectedBotProfile.description || 'An official Nexora server bot.'}</p></section>
            <section><h3>COMMANDS</h3><div className="nexora-bot-profile-commands">
              {(selectedBotProfile.commands || []).map(command => <article key={command.name}><code>/{command.name}</code><span>{command.description}<small className="nexora-app-command-usage">{command.usage || '/' + command.name}</small></span></article>)}
            </div></section>
            <section className="nexora-app-detail-install">
              <div><h3>SERVER INSTALLATION</h3><p>{communityBots.some(item => item.bot_key === selectedBotProfile.bot_key) ? 'This app is currently installed in this server.' : 'Add this app to your server to make its commands available.'}</p></div>
              {communityBots.some(item => item.bot_key === selectedBotProfile.bot_key)
                ? <button type="button" className="remove" disabled={botInstallBusy === selectedBotProfile.bot_key || !(isCommunityOwnerOrGlobalOwner || userRole === 'admin')} onClick={() => uninstallCommunityBot(selectedBotProfile.bot_key)}>{botInstallBusy === selectedBotProfile.bot_key ? 'Removing…' : 'Remove App'}</button>
                : <button type="button" disabled={!activeCommunityId || botInstallBusy === selectedBotProfile.bot_key || !(activeCommunity?.owner_id === session?.user?.id || userRole === 'owner' || userRole === 'admin')} onClick={() => installCommunityBot(selectedBotProfile.bot_key)}>{botInstallBusy === selectedBotProfile.bot_key ? 'Adding…' : 'Add to Server'}</button>}
            </section>
            {selectedBotProfile.bot_key === 'nexora-music' && <p className="nexora-bot-profile-note">Music commands are available in voice rooms. The dedicated bot voice participant is part of the upcoming audio-service phase.</p>}
          </div>
        </section>
      </div>
    )}
    {friendNicknameDialog && (
      <div className="nexora-friend-nickname-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !friendNicknameSaving) setFriendNicknameDialog(null) }}>
        <form className="nexora-friend-nickname-modal" onSubmit={event => { event.preventDefault(); saveFriendNickname() }}>
          <div className="nexora-friend-nickname-heading"><div><strong>{friendNicknames[friendNicknameDialog.member.id] ? 'Edit Friend Nickname' : 'Add Friend Nickname'}</strong><span>Only you can see this nickname.</span></div><button type="button" aria-label="Close" disabled={friendNicknameSaving} onClick={() => setFriendNicknameDialog(null)}><X size={17}/></button></div>
          <label htmlFor="nexora-friend-nickname-input">NICKNAME</label>
          <input id="nexora-friend-nickname-input" autoFocus maxLength={32} value={friendNicknameDraft} onChange={event => setFriendNicknameDraft(event.target.value)} placeholder={friendNicknameDialog.member.display_name || 'Enter a nickname'}/>
          <small>Leave it empty to remove your nickname.</small>
          <div className="nexora-friend-nickname-actions"><button type="button" className="secondary" disabled={friendNicknameSaving} onClick={() => setFriendNicknameDialog(null)}>Cancel</button><button type="submit" disabled={friendNicknameSaving}>{friendNicknameSaving ? 'Saving…' : 'Save'}</button></div>
        </form>
      </div>
    )}
    {dmContextMenu && (
      <div className="nexora-member-context-dismiss" onMouseDown={event => { if (event.target === event.currentTarget) setDmContextMenu(null) }} onContextMenu={event => { event.preventDefault(); setDmContextMenu(null) }}>
        <div className="nexora-dm-list-context-menu" style={{ left: `${dmContextMenu.x}px`, top: `${dmContextMenu.y}px` }} role="menu" aria-label="Direct message actions" onMouseDown={event => event.stopPropagation()} onContextMenu={event => event.preventDefault()}>
          <button type="button" role="menuitem" onClick={() => { markDmConversationRead(dmContextMenu.conversation.id); setDmContextMenu(null) }}>✓　Mark As Read</button>
          <div className="nexora-dm-list-context-divider"/>
          <button type="button" role="menuitem" disabled={!friends.includes(dmContextMenu.member.id)} onClick={() => { togglePinnedFriend(dmContextMenu.member.id); setDmContextMenu(null) }}><Pin size={14}/>　{pinnedFriends.some(item => item.friend_id === dmContextMenu.member.id) ? 'Unpin' : 'Pin'}</button>
          <button type="button" role="menuitem" onClick={() => { toggleFavoriteFriend(dmContextMenu.member.id); setDmContextMenu(null) }}>★　{favoriteFriendIds.includes(dmContextMenu.member.id) ? 'Remove from Favorites' : 'Add to Favorites'}</button>
          <div className="nexora-dm-list-context-divider"/>
          <button type="button" role="menuitem" onClick={() => { openMemberProfilePreview(dmContextMenu.member); setDmContextMenu(null) }}>Profile</button>
          <button type="button" role="menuitem" onClick={() => setNotice('Private voice calls are not available yet. The calling system will be added separately.')}>Start a Call</button>
          <button type="button" role="menuitem" onClick={() => { const member = dmContextMenu.member; setProfileNoteAutoEditUserId(member.id); openMemberProfilePreview(member); setDmContextMenu(null) }}>Add Note<small className="nexora-dm-context-subtext">Only visible to you</small></button>
          <button type="button" role="menuitem" onClick={() => { const member = dmContextMenu.member; setFriendNicknameDraft(friendNicknames[member.id] || ''); setFriendNicknameDialog({ member }); setDmContextMenu(null) }}>{friendNicknames[dmContextMenu.member.id] ? 'Edit Friend Nickname' : 'Add Friend Nickname'}</button>
          <button type="button" role="menuitem" onClick={closeDmFromContextMenu}>Close DM</button>
          <div className="nexora-dm-list-context-divider"/>
          <button type="button" role="menuitem" onClick={() => setNotice('Nexora Apps integration is coming soon.')}>Apps　›</button>
          <button type="button" role="menuitem" onClick={() => setNotice('Choose a community first to create an invite.')}>Invite to Server　›</button>
          {friends.includes(dmContextMenu.member.id) && <button type="button" role="menuitem" onClick={() => { const id = dmContextMenu.member.id; setDmContextMenu(null); unfriendMember(id) }}>Remove Friend</button>}
          <button type="button" role="menuitem" onClick={async () => { await saveDmContextSetting({ is_ignored: !dmContextSettings.is_ignored }); setDmContextMenu(null); setNotice(dmContextSettings.is_ignored ? 'Member is no longer ignored.' : 'Member ignored.') }}>{dmContextSettings.is_ignored ? 'Stop Ignoring' : 'Ignore'}</button>
          <button type="button" role="menuitem" className="is-danger" onClick={() => { const id = dmContextMenu.member.id; setDmContextMenu(null); blockUser(id) }}>Block</button>
          <div className="nexora-dm-list-context-divider"/>
          <button type="button" role="menuitem" onClick={() => saveDmContextSetting({ is_muted: !dmContextSettings.is_muted })}>{dmContextSettings.is_muted ? 'Unmute' : 'Mute'} @{dmContextMenu.member.display_name || 'member'}　›</button>
          <div className="nexora-dm-list-context-divider"/>
          <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(dmContextMenu.member.public_id || dmContextMenu.member.id); setNotice('User ID copied.') } catch { setNotice('Could not copy User ID.') } }}>▣　Copy User ID</button>
          <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(dmContextMenu.conversation.public_id || dmContextMenu.conversation.id); setNotice('Channel ID copied.') } catch { setNotice('Could not copy Channel ID.') } }}>▣　Copy Channel ID</button>
        </div>
      </div>
    )}
    {deleteChannelConfirm && <div className="nexora-delete-confirm-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !deleteChannelBusy) setDeleteChannelConfirm(null) }}>
      <section className="nexora-delete-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="nexora-delete-confirm-title">
        <div className="nexora-delete-confirm-icon"><AlertCircle size={24}/></div>
        <h2 id="nexora-delete-confirm-title">Delete {deleteChannelConfirm.type === 'voice' || deleteChannelConfirm.type === 'stage' ? 'Voice Channel' : 'Channel'}?</h2>
        <p>You are about to delete <strong>#{deleteChannelConfirm.name}</strong>. Its messages and channel data will be permanently deleted. This action cannot be undone.</p>
        <div className="nexora-delete-confirm-actions">
          <button type="button" disabled={deleteChannelBusy} onClick={() => setDeleteChannelConfirm(null)}>Cancel</button>
          <button type="button" className="danger" disabled={deleteChannelBusy} onClick={confirmDeleteManagedChannel}>{deleteChannelBusy ? 'Deleting…' : 'Delete Channel'}</button>
        </div>
      </section>
    </div>}
    {createCategoryOpen && <div className="nexora-category-create-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !createCategoryBusy) setCreateCategoryOpen(false) }}>
      <form className="nexora-category-create-modal" role="dialog" aria-modal="true" aria-labelledby="nexora-category-create-title" onSubmit={createChannelCategory}>
        <button type="button" className="nexora-category-create-close" aria-label="Close" disabled={createCategoryBusy} onClick={() => setCreateCategoryOpen(false)}><X size={18}/></button>
        <div className="nexora-category-create-icon"><FolderPlus size={21}/></div>
        <h2 id="nexora-category-create-title">Create Category</h2>
        <p>Organize your server channels into a category.</p>
        <label htmlFor="nexora-category-create-name">Category name</label>
        <input id="nexora-category-create-name" autoFocus maxLength={80} value={createCategoryName} onChange={event => { setCreateCategoryName(event.target.value); setCreateCategoryError('') }} placeholder="e.g. General" />
        {createCategoryError && <div className="nexora-category-create-error" role="alert">{createCategoryError}</div>}
        <div className="nexora-category-create-actions">
          <button type="button" disabled={createCategoryBusy} onClick={() => setCreateCategoryOpen(false)}>Cancel</button>
          <button type="submit" disabled={createCategoryBusy || !createCategoryName.trim()}>{createCategoryBusy ? 'Creating…' : 'Create Category'}</button>
        </div>
      </form>
    </div>}
    {channelSettingsTarget && <ChannelSettingsModal
      supabase={supabase}
      communityId={activeCommunityId}
      channel={channelSettingsTarget.channel || null}
      category={channelSettingsTarget.category || null}
      categories={channelCategories}
      roles={communityRoles}
      members={allMembers.filter(member => communityMemberIds.includes(member.id))}
      onClose={() => setChannelSettingsTarget(null)}
      onNotice={setNotice}
      onSaved={saved => {
        if (channelSettingsTarget.category) setChannelCategories(current => current.map(item => item.id === saved.id ? saved : item))
        else setChannels(current => current.map(item => item.id === saved.id ? saved : item))
      }}
      onDeleted={() => {
        if (channelSettingsTarget.category) {
          const categoryId = channelSettingsTarget.category.id
          setChannelCategories(current => current.filter(item => item.id !== categoryId))
          setChannels(current => current.map(item => item.category_id === categoryId ? { ...item, category_id: null } : item))
        } else {
          const channelId = channelSettingsTarget.channel.id
          setChannels(current => current.filter(item => item.id !== channelId))
        }
      }}
    />}
    {channelContextMenu && (
      <div className="nexora-member-context-dismiss" onMouseDown={event => { if (event.target === event.currentTarget) setChannelContextMenu(null) }} onContextMenu={event => { event.preventDefault(); setChannelContextMenu(null) }}>
        <div className="nexora-dm-list-context-menu" style={{ left: `${channelContextMenu.x}px`, top: `${channelContextMenu.y}px` }} role="menu" aria-label="Sidebar actions" onMouseDown={event => event.stopPropagation()} onContextMenu={event => event.preventDefault()}>
          {channelContextMenu.kind === "channel" && <>
            <button type="button" role="menuitem" onClick={() => { const channel = channelContextMenu.channel; setChannelContextMenu(null); setMainView("channels"); if (channel.type === "voice" || channel.type === "stage") openVoiceChannel(channel); else setActiveChannel(channel.id) }}>Open Chat</button>
            {canManageChannels && <button type="button" role="menuitem" onClick={() => { const channel = channelContextMenu.channel; setChannelContextMenu(null); loadCommunityRoles(); setChannelSettingsTarget({ channel }) }}>Edit Channel</button>}
            {canManageChannels && <button type="button" role="menuitem" onClick={() => { const channel = channelContextMenu.channel; setChannelContextMenu(null); duplicateManagedChannel(channel) }}>Duplicate Channel</button>}
            {canManageChannels && <button type="button" role="menuitem" onClick={() => { const channel = channelContextMenu.channel; setChannelContextMenu(null); setNewChannelType("voice"); setNewChannelCategoryId(channel.category_id || null); setNewChannel(""); setModal(true); setNotice(channel.category_id ? "The new voice channel will be created in this category." : "Create the voice channel.") }}>Create Voice Channel</button>}
            <div className="nexora-dm-list-context-divider"/>
            <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText("nexora://channel/" + (channelContextMenu.channel.public_id || channelContextMenu.channel.id)); setNotice("Channel link copied.") } catch { setNotice("Could not copy channel link.") } setChannelContextMenu(null) }}>Copy Link</button>
            <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(channelContextMenu.channel.public_id || channelContextMenu.channel.id); setNotice("Channel ID copied.") } catch { setNotice("Could not copy Channel ID.") } setChannelContextMenu(null) }}>Copy Channel ID</button>
            {canManageChannels && <button type="button" role="menuitem" className="is-danger" onClick={() => { const channel = channelContextMenu.channel; setChannelContextMenu(null); deleteManagedChannel(channel) }}>Delete Channel</button>}
          </>}
          {channelContextMenu.kind === "category-create" && <>
            <div className="nexora-dm-list-context-divider"/>
            <button type="button" role="menuitem" onClick={() => { const categoryId = channelContextMenu.categoryId; setChannelContextMenu(null); setNewChannelType("text"); setNewChannelCategoryId(categoryId); setNewChannel(""); setModal(true) }}><Hash size={16}/> Text Channel</button>
            <button type="button" role="menuitem" onClick={() => { const categoryId = channelContextMenu.categoryId; setChannelContextMenu(null); setNewChannelType("voice"); setNewChannelCategoryId(categoryId); setNewChannel(""); setModal(true) }}><Headphones size={16}/> Voice Channel</button>
          </>}
          {channelContextMenu.kind === "category" && <>
            <button type="button" role="menuitem" onClick={() => { const category = channelContextMenu.category; setChannelContextMenu(null); loadCommunityRoles(); setChannelSettingsTarget({ category }) }}>Edit Category</button>
            {canManageChannels && <button type="button" role="menuitem" onClick={() => { const category = channelContextMenu.category; setChannelContextMenu(null); setNewChannelType("text"); setNewChannelCategoryId(category.id); setNewChannel(""); setModal(true); setNotice("The new channel will be created inside " + category.name + ".") }}>Create Channel</button>}
            <div className="nexora-dm-list-context-divider"/>
            {canManageChannels && <button type="button" role="menuitem" className="is-danger" onClick={async () => { const category = channelContextMenu.category; setChannelContextMenu(null); if (!window.confirm("Delete category " + category.name + " and permanently delete all text and voice channels inside it?")) return; const { error } = await supabase.rpc("nexora_delete_channel_category", { _community_id: activeCommunityId, _category_id: category.id }); if (error) setNotice("Could not delete category: " + error.message); else { setChannelCategories(items => items.filter(item => item.id !== category.id)); setChannels(items => items.filter(item => item.category_id !== category.id)); setNotice("Category " + category.name + " and its channels deleted.") } }}>Delete Category</button>}
          </>}
          {channelContextMenu.kind === "sidebar" && <>
            <button type="button" role="menuitem" onClick={() => { setChannelContextMenu(null); setNewChannelType("text"); setNewChannelCategoryId(null); setNewChannel(""); setModal(true) }}>Create Channel</button>
            {canManageChannels && <button type="button" role="menuitem" onClick={() => { setChannelContextMenu(null); setCreateCategoryName(""); setCreateCategoryError(""); setCreateCategoryOpen(true) }}>Create Category</button>}
            <div className="nexora-dm-list-context-divider"/>
            <button type="button" role="menuitem" onClick={() => { setChannelContextMenu(null); createCommunityInvite() }}>Invite to Server</button>
          </>}
        </div>
      </div>
    )}
    {memberContextMenu && (
      <div className="nexora-member-context-dismiss" onMouseDown={event => { if (event.target === event.currentTarget) setMemberContextMenu(null) }} onContextMenu={event => { event.preventDefault(); setMemberContextMenu(null) }}>
        <div className="nexora-member-context-menu" style={{ left: `${memberContextMenu.x}px`, top: `${memberContextMenu.y}px` }} role="menu" aria-label={`${memberContextMenu.member.display_name || 'Member'} actions`} onMouseDown={event => event.stopPropagation()} onContextMenu={event => event.preventDefault()}>
          <div className="nexora-member-context-heading"><Avatar name={memberContextMenu.member.display_name || 'Nexora user'} url={memberContextMenu.member.avatar_url}/><span><strong>{memberContextMenu.member.display_name || 'Nexora user'}</strong><small>{userTagLabel(memberContextMenu.member.user_tag)}</small></span></div>
          <button type="button" role="menuitem" onClick={() => { openMemberProfilePreview(memberContextMenu.member, undefined, memberContextMenu.serverContext); setMemberContextMenu(null) }}><Users size={16}/> View Profile</button>
          <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(memberContextMenu.member.public_id || memberContextMenu.member.id); setNotice('User ID copied.') } catch { setNotice('Could not copy User ID.') } setMemberContextMenu(null) }}>▣　Copy User ID</button>
          {memberContextMenu.member.id !== session.user.id && <>
            <button type="button" role="menuitem" onClick={() => { const id = memberContextMenu.member.id; setMemberContextMenu(null); openDirectMessage(id) }}><MessageSquare size={16}/> Message</button>
            {(() => {
              const id = memberContextMenu.member.id
              const outgoingRequest = friendRequests.find(request => request.user_id === session.user.id && request.friend_id === id)
              const incomingRequest = friendRequests.find(request => request.user_id === id && request.friend_id === session.user.id)
              const alreadyFriends = friends.includes(id)
              if (alreadyFriends) return <><button type="button" role="menuitem" onClick={() => { const member = memberContextMenu.member; setFriendNicknameDraft(friendNicknames[id] || ''); setFriendNicknameDialog({ member }); setMemberContextMenu(null) }}><Pencil size={16}/> {friendNicknames[id] ? 'Edit Friend Nickname' : 'Add Friend Nickname'}</button><button type="button" role="menuitem" onClick={() => { setMemberContextMenu(null); unfriendMember(id) }}><UserMinus size={16}/> Remove Friend</button></>
              if (incomingRequest) return <button type="button" role="menuitem" onClick={() => { setMemberContextMenu(null); respondFriendRequest(incomingRequest.id, 'accepted') }}><UserPlus size={16}/> Accept Friend Request</button>
              if (outgoingRequest) return <button type="button" role="menuitem" disabled><Check size={16}/> Request Sent</button>
              return <button type="button" role="menuitem" onClick={() => { setMemberContextMenu(null); sendFriendRequest(id) }}><UserPlus size={16}/> Add Friend</button>
            })()}
            <button type="button" role="menuitem" className="is-danger" onClick={() => { const id = memberContextMenu.member.id; setMemberContextMenu(null); blockUser(id) }}><ShieldAlert size={16}/> Block</button>
            {memberContextMenu.serverContext && activeCommunity && communityMemberIds.includes(memberContextMenu.member.id) && memberContextMenu.member.id !== session.user.id && (activeCommunity.owner_id === session.user.id || userRole === 'owner' || userRole === 'admin') && <>
              <div className="nexora-member-context-separator"/>
              <button type="button" role="menuitem" className="is-danger" onClick={() => { const id = memberContextMenu.member.id; setMemberContextMenu(null); moderateCommunityMember(id, 'kick') }}><UserMinus size={16}/> Kick from Community</button>
              <button type="button" role="menuitem" className="is-danger" onClick={() => { const id = memberContextMenu.member.id; setMemberContextMenu(null); moderateCommunityMember(id, 'ban') }}><ShieldCheck size={16}/> Ban from Community</button>
            </>}
          </>}
        </div>
      </div>
    )}
    {reportDialogMessage && (
      <div className="nexora-moderation-backdrop" onMouseDown={event => {
        if (event.target === event.currentTarget && !reportSubmitting) {
          setReportDialogMessage(null)
          setReportReason('')
        }
      }}>
        <form className="nexora-moderation-modal is-ban" onSubmit={submitDirectMessageReport} role="dialog" aria-modal="true" aria-labelledby="nexora-report-title">
          <button type="button" className="nexora-moderation-close" onClick={() => { if (!reportSubmitting) { setReportDialogMessage(null); setReportReason('') } }} aria-label="Close" disabled={reportSubmitting}>
            <X size={19}/>
          </button>
          <div className="nexora-moderation-symbol"><ShieldAlert size={25}/></div>
          <div className="nexora-moderation-eyebrow">MESSAGE MODERATION</div>
          <h2 id="nexora-report-title">Report message</h2>
          <p className="nexora-moderation-intro">Tell the Nexora moderation team why this message should be reviewed.</p>
          <div className="nexora-moderation-member">
            <div><strong>{allMembers.find(member => member.id === reportDialogMessage.sender_id)?.display_name || 'Nexora member'}</strong><span>Reported message</span></div>
          </div>
          <blockquote className="nexora-report-message-preview">{String(reportDialogMessage.content || '').startsWith('GIF:') ? 'Attached GIF' : String(reportDialogMessage.content || '').slice(0, 500)}</blockquote>
          <label className="nexora-moderation-reason-label" htmlFor="nexora-report-reason">REASON <span>REQUIRED</span></label>
          <textarea id="nexora-report-reason" value={reportReason} onChange={event => setReportReason(event.target.value)} placeholder="Explain why you're reporting this message…" maxLength={1000} rows={4} required disabled={reportSubmitting}/>
          <div className="nexora-moderation-footer">
            <button type="button" className="nexora-moderation-cancel" onClick={() => { setReportDialogMessage(null); setReportReason('') }} disabled={reportSubmitting}>Cancel</button>
            <button type="submit" className="nexora-moderation-confirm" disabled={reportSubmitting || !reportReason.trim()}>
              {reportSubmitting ? 'Submitting…' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    )}
    {moderationDialog && (
      <div className="nexora-moderation-backdrop" onMouseDown={event => {
        if (event.target === event.currentTarget && !moderationBusy) {
          setModerationDialog(null)
          setModerationReason('')
        }
      }}>
        <form className={`nexora-moderation-modal ${moderationDialog.action === 'ban' ? 'is-ban' : 'is-kick'}`} onSubmit={confirmModerateCommunityMember} role="dialog" aria-modal="true" aria-labelledby="nexora-moderation-title">
          <button type="button" className="nexora-moderation-close" onClick={() => { if (!moderationBusy) { setModerationDialog(null); setModerationReason('') } }} aria-label="Close" disabled={moderationBusy}>
            <X size={19}/>
          </button>
          <div className="nexora-moderation-symbol">
            {moderationDialog.action === 'ban' ? <ShieldCheck size={25}/> : <UserMinus size={25}/>}
          </div>
          <div className="nexora-moderation-eyebrow">COMMUNITY MODERATION</div>
          <h2 id="nexora-moderation-title">{moderationDialog.action === 'ban' ? 'Ban member' : 'Kick member'}</h2>
          <p className="nexora-moderation-intro">
            {moderationDialog.action === 'ban'
              ? 'This member will be removed from the community and won’t be able to rejoin while the ban is active.'
              : 'This member will be removed from the community. They may be able to rejoin with a valid invite.'}
          </p>
          <div className="nexora-moderation-member">
            <Avatar name={moderationDialog.target?.display_name || 'Nexora user'} url={moderationDialog.target?.avatar_url}/>
            <div>
              <strong>{moderationDialog.target?.display_name || 'Nexora user'}</strong>
              <span>{userTagLabel(moderationDialog.target?.user_tag)}</span>
            </div>
            <span className="nexora-moderation-server">{activeCommunity?.name || 'Community'}</span>
          </div>
          <label className="nexora-moderation-reason-label" htmlFor="nexora-moderation-reason">REASON <span>OPTIONAL</span></label>
          <textarea
            id="nexora-moderation-reason"
            value={moderationReason}
            onChange={event => setModerationReason(event.target.value)}
            placeholder={moderationDialog.action === 'ban' ? 'Why are you banning this member?' : 'Why are you kicking this member?'}
            maxLength={500}
            rows={3}
            disabled={moderationBusy}
          />
          <div className="nexora-moderation-footer">
            <button type="button" className="nexora-moderation-cancel" onClick={() => { setModerationDialog(null); setModerationReason('') }} disabled={moderationBusy}>Cancel</button>
            <button type="submit" className="nexora-moderation-confirm" disabled={moderationBusy}>
              {moderationBusy ? <><LoaderCircle size={16} className="spin"/> Please wait…</> : moderationDialog.action === 'ban' ? <><ShieldCheck size={16}/> Ban member</> : <><UserMinus size={16}/> Kick member</>}
            </button>
          </div>
        </form>
      </div>
    )}
    {profileServerTagPreview && <div className="nexora-server-tag-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setProfileServerTagPreview(null) }}><section className="nexora-server-tag-popover nexora-profile-tag-preview-card" role="dialog" aria-modal="true" aria-label="Server tag preview">
      <button type="button" className="nexora-server-tag-close" aria-label="Close preview" onClick={() => setProfileServerTagPreview(null)}>×</button>
      {profileServerTagPreview.is_public === false ? <div className="nexora-profile-tag-private-view"><div className="nexora-server-tag-server-icon">🔒</div><h3>Private Server</h3><span className="nexora-server-tag-code"><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === profileServerTagPreview.server_tag_icon_url) ? profileServerTagPreview.server_tag_icon_url : 'nova'} size={14}/> {profileServerTagPreview.server_tag}</span><p className="nexora-server-tag-private">Private Server</p></div> : <>
        <div className="nexora-profile-tag-banner" style={profileServerTagPreview.banner_url ? { backgroundImage: 'url("' + profileServerTagPreview.banner_url + '")' } : undefined}>
          <div className="nexora-profile-tag-large-icon">{profileServerTagPreview.icon_url ? <img src={profileServerTagPreview.icon_url} alt=""/> : (profileServerTagPreview.name || 'S').slice(0,1).toUpperCase()}</div>
        </div>
        <div className="nexora-profile-tag-content">
          <div className="nexora-profile-tag-heading"><h3>{profileServerTagPreview.name}</h3>{profileServerTagPreview.featured && <span><Sparkles size={11}/> FEATURED</span>}</div>
          <div className="nexora-profile-tag-stats"><span><span className="nexora-profile-tag-online-dot"/> Public Server</span><span><Users size={13}/>{Number(profileServerTagPreview.member_count || 0).toLocaleString()} Members</span><span>Est. {profileServerTagPreview.created_at ? new Date(profileServerTagPreview.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Nexora'}</span></div>
          <p className="nexora-profile-tag-description">{profileServerTagPreview.description || 'A Nexora community.'}</p>
          <div className="nexora-profile-tag-code-row"><span className="nexora-server-tag-code"><ServerTagGlyph name={SERVER_TAG_GLYPHS.some(icon => icon.value === profileServerTagPreview.server_tag_icon_url) ? profileServerTagPreview.server_tag_icon_url : 'nova'} size={14}/> {profileServerTagPreview.server_tag}</span></div>
          <button type="button" className="nexora-profile-tag-join" onClick={joinCommunityFromProfileTag}>{communities.some(item => item.id === profileServerTagPreview.id) ? 'Go to Server' : 'Go to Server'}</button>
        </div>
      </>}
    </section></div>}
    {serverTagPreview && communityServerTag?.server_tag && <div className="nexora-server-tag-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setServerTagPreview(false) }}><section className="nexora-server-tag-popover"><button type="button" className="nexora-server-tag-close" onClick={() => setServerTagPreview(false)}>×</button><div className="nexora-server-tag-server-icon">{activeCommunity?.icon_url ? <img src={activeCommunity.icon_url} alt=""/> : (activeCommunity?.name || 'S').slice(0,1)}</div><h3>{activeCommunity?.name}</h3><span className="nexora-server-tag-code">{communityServerTag.server_tag}</span>{communityServerTag.is_public === false ? <p className="nexora-server-tag-private">Private Server</p> : <button type="button" onClick={joinCommunityFromServerTag}>Join Server</button>}</section></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    {serverInviteModalOpen && activeCommunity && <div className="modal-backdrop nexora-server-invite-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setServerInviteModalOpen(false) }}>
      <section className="nexora-server-invite-modal" role="dialog" aria-modal="true" aria-labelledby="nexora-server-invite-title">
        <button type="button" className="nexora-server-invite-close" aria-label="Close invite window" onClick={() => setServerInviteModalOpen(false)}><X size={20}/></button>
        <div className="nexora-server-invite-content">
          <h2 id="nexora-server-invite-title">Invite friends to {activeCommunity.name}</h2>
          <p>Recipients will land in # {channels.find(channel => !['voice', 'stage'].includes(channel.type))?.name || 'general'}</p>
          <label className="nexora-server-invite-search"><Search size={17}/><input value={serverInviteSearch} onChange={event => setServerInviteSearch(event.target.value)} placeholder="Search for friends" autoFocus /></label>
          <div className="nexora-server-invite-friends">
            {friends.filter(id => {
              const member = allMembers.find(item => item.id === id)
              const query = serverInviteSearch.trim().toLowerCase()
              return member && (!query || getFriendDisplayName(member).toLowerCase().includes(query) || String(member.user_tag || '').toLowerCase().includes(query))
            }).map(id => {
              const member = allMembers.find(item => item.id === id)
              const alreadyMember = communityMemberIds.includes(id)
              const sent = serverInviteSentIds.includes(id)
              return <div className="nexora-server-invite-friend" key={id}>
                <Avatar name={getFriendDisplayName(member)} url={member?.avatar_url} seed={id}/>
                <span className="nexora-server-invite-friend-name"><strong>{getFriendDisplayName(member)}</strong><small>{member?.user_tag ? '#' + member.user_tag : 'Nexora friend'}</small></span>
                <button type="button" disabled={alreadyMember || sent || serverInviteSendingId === id || !serverInviteLink} onClick={() => sendServerInviteToFriend(id)}>
                  {serverInviteSendingId === id ? 'Sending…' : alreadyMember ? 'Already in server' : sent ? 'Invited' : 'Invite'}
                </button>
              </div>
            })}
            {friends.filter(id => {
              const member = allMembers.find(item => item.id === id)
              const query = serverInviteSearch.trim().toLowerCase()
              return member && (!query || getFriendDisplayName(member).toLowerCase().includes(query) || String(member.user_tag || '').toLowerCase().includes(query))
            }).length === 0 && <div className="nexora-server-invite-empty">{serverInviteSearch ? 'No friends match your search.' : 'Your friends will appear here.'}</div>}
          </div>
        </div>
        <div className="nexora-server-invite-link-area">
          <strong>Or, send a server invite link to a friend</strong>
          <div className="nexora-server-invite-link-row">
            <input readOnly value={serverInviteLoading ? 'Creating invite link…' : serverInviteLink} placeholder="Invite link"/>
            <button type="button" disabled={!serverInviteLink} onClick={async () => { try { await navigator.clipboard.writeText(serverInviteLink); setNotice('Invite link copied!') } catch { setNotice(serverInviteLink) } }}><Copy size={15}/> Copy</button>
          </div>
          <small>{serverInviteExpiryHours === 'never' ? 'Your invite link never expires.' : 'Your invite link expires in ' + (serverInviteExpiryHours === '24' ? '24 hours' : serverInviteExpiryHours === '168' ? '7 days' : '30 days') + '.'} <button type="button" onClick={() => setServerInviteEditing(open => !open)}>Edit invite link.</button></small>
          {serverInviteEditing && <div className="nexora-server-invite-edit">
            <label>EXPIRES AFTER
              <select value={serverInviteExpiryHours} onChange={event => setServerInviteExpiryHours(event.target.value)}>
                <option value="24">24 hours</option><option value="168">7 days</option><option value="720">30 days</option><option value="never">Never</option>
              </select>
            </label>
            <button type="button" disabled={serverInviteLoading} onClick={updateServerInviteExpiry}>{serverInviteLoading ? 'Saving…' : 'Generate new link'}</button>
          </div>}
        </div>
      </section>
    </div>}

    {communityWelcomePrompt && <div className="nexora-moderation-backdrop" role="presentation">
      <section className="nexora-moderation-modal" role="dialog" aria-modal="true" aria-labelledby="nexora-community-welcome-title">
        <div className="nexora-moderation-eyebrow">COMMUNITY ONBOARDING</div>
        <h2 id="nexora-community-welcome-title">{communityWelcomePrompt.welcome_title || 'Welcome to the community'}</h2>
        <p className="nexora-moderation-intro">{communityWelcomePrompt.welcome_message || ('Welcome to ' + communityWelcomePrompt.communityName + '!')}</p>
        {!!(communityWelcomePrompt.rules || []).length && <ol className="nexora-community-welcome-rules">{communityWelcomePrompt.rules.map((rule, index) => <li key={index}>{rule}</li>)}</ol>}
        <div className="nexora-moderation-footer">
          <button type="button" className="nexora-moderation-confirm" onClick={async () => {
            const prompt = communityWelcomePrompt
            const { error } = await supabase.rpc('nexora_community_complete_onboarding', { _community_id: prompt.communityId })
            if (error) { setNotice('Could not record onboarding: ' + error.message); return }
            setCommunityWelcomePrompt(null)
            setNotice('Welcome to ' + prompt.communityName + '!')
          }}>I have read the rules</button>
        </div>
      </section>
    </div>}
    {communityModal && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setCommunityModal(false) }}><form className="modal nexora-community-modal" onSubmit={communityMode === 'create' ? createCommunity : joinCommunity}><button type="button" className="modal-close" onClick={() => setCommunityModal(false)}><X size={18}/></button><div className="modal-icon"><MessageCircle size={21}/></div><h2>{communityMode === 'create' ? 'Create a community' : 'Join a community'}</h2><p>{communityMode === 'create' ? 'Give your new community a name. You can invite people after creating it.' : 'Paste a Nexora invite link or invitation code to join.'}</p><div className="nexora-community-tabs">{platformFeatureFlags.new_community_creation !== false && <button type="button" className={communityMode === 'create' ? 'active' : ''} onClick={() => setCommunityMode('create')}>Create</button>}<button type="button" className={communityMode === 'join' ? 'active' : ''} onClick={() => setCommunityMode('join')}>Join</button></div>{communityMode === 'create' ? <><label>COMMUNITY NAME</label><input autoFocus value={communityName} onChange={e => setCommunityName(e.target.value)} placeholder="e.g. Gaming Lounge" maxLength={50}/></> : <><label>INVITE LINK OR CODE</label><input autoFocus value={inviteInput} onChange={e => setInviteInput(e.target.value)} placeholder="nexora://invite/… or paste code"/></>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setCommunityModal(false)}>Cancel</button><button type="submit" className="create-button" disabled={communityBusy || !(communityMode === 'create' ? communityName.trim().length >= 2 : inviteInput.trim())}>{communityBusy ? 'Please wait…' : communityMode === 'create' ? 'Create community' : 'Join community'}</button></div></form></div>}
    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget){setModal(false);setNewChannelCategoryId(null)}}}><form className="modal nexora-channel-create-modal" onSubmit={createChannel}><button type="button" className="modal-close" onClick={() => { setModal(false); setNewChannelCategoryId(null) }}><X size={18}/></button><div className="modal-icon">{newChannelType === 'stage' ? <AudioLines size={21}/> : newChannelType === 'voice' ? <Headphones size={21}/> : <Hash size={21}/>}</div><h2>Create a {newChannelType === 'stage' ? 'stage channel' : newChannelType === 'voice' ? 'voice room' : 'text channel'}</h2><p>{newChannelType === 'stage' ? 'Create a moderated space with speakers, an audience and hand-raise requests.' : newChannelType === 'voice' ? 'Create a room where community members will be able to talk together.' : 'Add a text channel that community members can use to chat.'}</p>{newChannelCategoryId == null && <><label>CHANNEL TYPE</label><NexoraSelect ariaLabel="Channel type" value={newChannelType} onChange={setNewChannelType} options={[{ value: "text", label: "Text channel" }, { value: "voice", label: "Voice room" }, { value: "stage", label: "Stage channel" }]}/></>}<label>CHANNEL NAME</label><input autoFocus value={newChannel} onChange={e => setNewChannel(e.target.value)} placeholder={newChannelType === 'voice' ? 'e.g. Lounge' : 'e.g. announcements'} maxLength={40}/><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => { setModal(false); setNewChannelCategoryId(null) }}>Cancel</button><button type="submit" className="create-button" disabled={!newChannel.trim()}><Plus size={16}/> Create</button></div></form></div>}
    <NexoraDesktopExperience
      userId={session.user.id}
      mainView={mainView}
      setMainView={setMainView}
      setHomeMode={setHomeMode}
      setActiveDm={setActiveDm}
      activeDm={activeDm}
      setActiveChannel={setActiveChannel}
      setActiveCommunityId={setActiveCommunityId}
      setDmTab={setDmTab}
      dmConversations={dmConversations}
      dmUnreadCounts={dmUnreadCounts}
      friends={friends}
      allMembers={allMembers}
      communities={communities}
      activeCommunityId={activeCommunityId}
      notificationSettings={notificationSettings}
      updateNotificationSetting={updateNotificationSetting}
      appearanceSettings={appearanceSettings}
      updateAppearance={updateAppearance}
      privacySettings={privacySettings}
      savePrivacySettings={savePrivacySettings}
      blockedCount={blockedUsers.length}
      onNotice={setNotice}
      isNexoraPlusMax={isNexoraPlusMax}
      setUserSettingsTab={setUserSettingsTab}
    />
  </main>
}