import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Activity, Bell, CalendarDays, Check, ChevronRight, Clock3, Command, Eye, EyeOff,
  Gamepad2, History, Home, LayoutDashboard, Lock, Maximize2, Mic, Minimize2,
  Monitor, Moon, Move, Music2, Palette, PanelLeft, PanelRight, Plus, Search,
  Settings2, ShieldCheck, Sparkles, Sun, Users, Volume2, VolumeX, X
} from 'lucide-react'

const safeRead = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value ?? fallback
  } catch { return fallback }
}
const safeWrite = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}
const VIEW_LABELS = {
  channels: 'Servers', friends: 'Friends', dm: 'Direct messages', discover: 'Discover',
  admin: 'Admin dashboard', elevate: 'Nexora Elevate', 'voice-room': 'Voice room',
  'voice-settings': 'Voice settings', 'server-settings': 'Server settings'
}
const THEMES = [
  { id: 'dark', label: 'Dark', color: '#171824' },
  { id: 'midnight', label: 'Midnight', color: '#101827' },
  { id: 'amoled', label: 'AMOLED', color: '#050506' },
  { id: 'lavender', label: 'Lavender', color: '#211b30' }
]
const COMMANDS = [
  { id: 'home', label: 'Open Home', hint: 'Friends and DMs', icon: Home, run: p => { p.setHomeMode(true); p.setMainView('friends') } },
  { id: 'servers', label: 'Open Servers', hint: 'Community channels', icon: LayoutDashboard, run: p => { p.setHomeMode(false); p.setMainView('channels') } },
  { id: 'friends', label: 'Open Friends', hint: 'Your friends list', icon: Users, run: p => { p.setHomeMode(true); p.setMainView('friends') } },
  { id: 'discover', label: 'Discover', hint: 'Find communities and people', icon: Search, run: p => { p.setHomeMode(true); p.setMainView('discover') } },
  { id: 'voice', label: 'Voice Settings', hint: 'Microphone and audio devices', icon: Mic, run: p => { p.setMainView('voice-settings'); p.openSettings('voice') } },
  { id: 'privacy', label: 'Privacy Center', hint: 'Privacy preferences', icon: ShieldCheck, run: p => p.openSettings('privacy') },
  { id: 'appearance', label: 'Appearance', hint: 'Themes and motion', icon: Palette, run: p => p.openSettings('appearance') },
  { id: 'notifications', label: 'Notifications', hint: 'Notification preferences', icon: Bell, run: p => p.openSettings('notifications') },
  { id: 'control', label: 'Open Control Center', hint: 'Quick app controls', icon: Settings2, run: p => p.setPanel('control') },
  { id: 'widgets', label: 'Open Widgets', hint: 'Clock, calendar and activity', icon: CalendarDays, run: p => p.setPanel('widgets') },
  { id: 'history', label: 'Recent History', hint: 'Recently opened sections', icon: History, run: p => p.setPanel('history') },
  { id: 'theme', label: 'Live Theme Studio', hint: 'Customize Nexora', icon: Sparkles, run: p => p.setPanel('theme') }
]

function FloatingWindow({ windowItem, onClose, children }) {
  const [position, setPosition] = useState(windowItem.position || { x: 28, y: 100 })
  const [dragging, setDragging] = useState(false)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!dragging) return undefined
    const move = event => setPosition(current => ({
      x: Math.max(8, Math.min(window.innerWidth - 260, event.clientX - offset.x)),
      y: Math.max(8, Math.min(window.innerHeight - 100, event.clientY - offset.y))
    }))
    const stop = () => setDragging(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop) }
  }, [dragging, offset])
  return <section className="nexora-desktop-float-window" style={{ left: position.x, top: position.y }} aria-label={windowItem.title}>
    <header onPointerDown={event => { if (event.target.closest('button')) return; setOffset({ x: event.clientX - position.x, y: event.clientY - position.y }); setDragging(true) }}>
      <span><Move size={13}/>{windowItem.title}</span><button type="button" onClick={onClose} aria-label="Close floating window"><X size={15}/></button>
    </header>
    <div className="nexora-desktop-float-body">{children}</div>
  </section>
}

export default function NexoraDesktopExperience(props) {
  const {
    userId, mainView, setMainView, setHomeMode, setActiveDm, activeDm, setActiveChannel, setActiveCommunityId, setDmTab,
    dmConversations = [], dmUnreadCounts = {}, friends = [], allMembers = [],
    communities = [], activeCommunityId, joinedVoiceChannelId, voiceMicMuted, voiceDeafened, toggleVoiceMic = () => {}, toggleVoiceDeafen = () => {}, notificationSettings = {},
    updateNotificationSetting = () => {}, appearanceSettings = {},
    updateAppearance = () => {}, privacySettings = {},
    savePrivacySettings = () => {}, blockedCount = 0, onNotice = () => {},
    isNexoraPlusMax = false, setUserSettingsTab = () => {}
  } = props
  const storageKey = 'nexora-desktop:' + (userId || 'guest')
  const [panel, setPanel] = useState('')
  const [commandOpen, setCommandOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState('')
  const [commandIndex, setCommandIndex] = useState(0)
  const [density, setDensity] = useState(() => safeRead(storageKey + ':density', 'comfortable'))
  const [hideMembers, setHideMembers] = useState(() => safeRead(storageKey + ':hide-members', false))
  const [wideChat, setWideChat] = useState(() => safeRead(storageKey + ':wide-chat', false))
  const [channelWidth, setChannelWidth] = useState(() => safeRead(storageKey + ':channel-width', 250))
  const [memberWidth, setMemberWidth] = useState(() => safeRead(storageKey + ':member-width', 225))
  const [widgets, setWidgets] = useState(() => safeRead(storageKey + ':widgets', { clock: true, calendar: true, friends: true, activity: true }))
  const [notifications, setNotifications] = useState(() => safeRead(storageKey + ':notifications', []))
  const [history, setHistory] = useState(() => safeRead(storageKey + ':history', []))
  const [floatWindows, setFloatWindows] = useState([])
  const [notes, setNotes] = useState(() => safeRead(storageKey + ':notes', ''))
  const [now, setNow] = useState(Date.now())
  const [startup, setStartup] = useState(() => safeRead(storageKey + ':startup', { animation: true, openAtLogin: false }))
  const [startupVisible, setStartupVisible] = useState(false)
  const [loginSettingBusy, setLoginSettingBusy] = useState(false)
  const [notificationFilter, setNotificationFilter] = useState('all')
  const unreadTotal = Object.values(dmUnreadCounts).reduce((sum, value) => sum + (Number(value) || 0), 0)
  const activeCommunity = communities.find(item => item.id === activeCommunityId)
  const totalFriendsOnline = friends.filter(id => allMembers.some(member => member.id === id && member.status && member.status !== 'offline')).length

  const openSettings = useCallback(tab => {
    setMainView('voice-settings')
    setHomeMode(false)
    setUserSettingsTab(tab)
    setPanel('')
    setCommandOpen(false)
  }, [setMainView, setHomeMode, setUserSettingsTab])

  const runCommand = useCallback(command => {
    if (!command) return
    command.run({ ...props, openSettings, setPanel })
    setCommandOpen(false)
    setCommandQuery('')
  }, [props, openSettings])

  const filteredCommands = useMemo(() => {
    const query = commandQuery.trim().toLowerCase()
    return COMMANDS.filter(item => !query || (item.label + ' ' + item.hint).toLowerCase().includes(query))
  }, [commandQuery])

  useEffect(() => {
    const activateShortcut = shortcut => {
      if (shortcut === 'command-palette') {
        setCommandOpen(true)
        setPanel('')
      } else if (shortcut === 'control-center') {
        setPanel(current => current === 'control' ? '' : 'control')
      }
    }

    // Electron sends these from before-input-event, which also catches shortcuts
    // while a text field or other renderer control is focused.
    const unsubscribe = window.nexoraDesktop?.onShortcut?.(activateShortcut)

    // Keep the same shortcuts available when running Nexora in a regular browser.
    const onKeyDown = event => {
      const key = String(event.key || '').toLowerCase()
      const hasPrimaryModifier = event.ctrlKey || event.metaKey
      if (hasPrimaryModifier && !event.altKey && !event.shiftKey && key === 'k') {
        event.preventDefault()
        event.stopPropagation()
        activateShortcut('command-palette')
      } else if (hasPrimaryModifier && !event.altKey && event.shiftKey && key === 'u') {
        event.preventDefault()
        event.stopPropagation()
        activateShortcut('control-center')
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!commandOpen) return
    setCommandIndex(0)
    const input = document.querySelector('.nexora-desktop-command-input')
    input?.focus()
  }, [commandOpen])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const conversation = mainView === 'dm' ? activeDm : null
    const otherId = conversation ? (conversation.user_one === userId ? conversation.user_two : conversation.user_one) : null
    const other = otherId ? allMembers.find(member => member.id === otherId) : null
    const label = conversation ? 'DM · ' + (other?.display_name || 'Conversation') : (VIEW_LABELS[mainView] || mainView)
    const conversationId = conversation?.id || null
    setHistory(current => {
      if (current[0]?.view === mainView && current[0]?.conversationId === conversationId && current[0]?.community === (activeCommunity?.name || '')) return current
      const next = [{ view: mainView, label, conversationId, at: Date.now(), community: activeCommunity?.name || '' }, ...current].slice(0, 40)
      safeWrite(storageKey + ':history', next)
      return next
    })
  }, [mainView, activeDm?.id, activeCommunity?.name, storageKey, userId, allMembers])

  useEffect(() => {
    const onNotification = event => {
      const item = event.detail
      if (!item?.title) return
      setNotifications(current => {
        const next = [{ id: item.id || String(Date.now()), title: String(item.title).slice(0, 100), body: String(item.body || '').slice(0, 240), kind: item.kind || 'message', at: Date.now(), conversationId: item.conversationId || null, channelId: item.channelId || null }, ...current].slice(0, 100)
        safeWrite(storageKey + ':notifications', next)
        return next
      })
    }
    window.addEventListener('nexora:desktop-notification', onNotification)
    return () => window.removeEventListener('nexora:desktop-notification', onNotification)
  }, [storageKey])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.nexoraDesktopDensity = density
    root.dataset.nexoraHideMembers = String(hideMembers)
    root.dataset.nexoraWideChat = String(wideChat)
    root.dataset.nexoraCustomWidths = 'true'
    root.style.setProperty('--nexora-channel-sidebar-width', channelWidth + 'px')
    root.style.setProperty('--nexora-member-sidebar-width', memberWidth + 'px')
    safeWrite(storageKey + ':channel-width', channelWidth)
    safeWrite(storageKey + ':member-width', memberWidth)
    safeWrite(storageKey + ':density', density)
    safeWrite(storageKey + ':hide-members', hideMembers)
    safeWrite(storageKey + ':wide-chat', wideChat)
  }, [density, hideMembers, wideChat, channelWidth, memberWidth, storageKey])

  useEffect(() => { safeWrite(storageKey + ':widgets', widgets) }, [widgets, storageKey])
  useEffect(() => { safeWrite(storageKey + ':notes', notes) }, [notes, storageKey])
  useEffect(() => { safeWrite(storageKey + ':startup', startup) }, [startup, storageKey])

  useEffect(() => {
    const getter = window.nexoraDesktop?.getStartAtLogin
    if (typeof getter !== 'function') return undefined
    let alive = true
    getter().then(result => { if (alive && result?.ok) setStartup(current => ({ ...current, openAtLogin: Boolean(result.openAtLogin) })) }).catch(() => {})
    return () => { alive = false }
  }, [userId])

  useEffect(() => {
    if (!startup.animation) { setStartupVisible(false); return undefined }

    setStartupVisible(true)
    const timer = window.setTimeout(() => setStartupVisible(false), 1800)
    return () => window.clearTimeout(timer)
  }, [userId, startup.animation])

  const openFloat = type => {
    const titles = { notes: 'Quick Notes', friends: 'Friends', dms: 'Direct Messages', servers: 'Servers', activity: 'App Activity' }
    setFloatWindows(current => current.some(item => item.type === type) ? current : [...current, { type, title: titles[type] }])
  }
  const closeFloat = type => setFloatWindows(current => current.filter(item => item.type !== type))
  const openConversation = conversation => {
    if (!conversation) return
    setHomeMode(true)
    setMainView('dm')
    setDmTab(conversation.status === 'pending' && conversation.requested_by !== userId ? 'requests' : 'messages')
    setActiveDm(conversation)
    setPanel('')
    setCommandOpen(false)
  }
  const setLayoutPreset = preset => {
    if (preset === 'focused') { setDensity('compact'); setHideMembers(true); setWideChat(true); setChannelWidth(210); setMemberWidth(190) }
    else if (preset === 'balanced') { setDensity('comfortable'); setHideMembers(false); setWideChat(false); setChannelWidth(250); setMemberWidth(225) }
    else { setDensity('spacious'); setHideMembers(false); setWideChat(false); setChannelWidth(280); setMemberWidth(260) }
  }
  const updateStartup = async (key, value) => {
    if (key === 'openAtLogin' && typeof window.nexoraDesktop?.setStartAtLogin === 'function') {
      setLoginSettingBusy(true)
      try {
        const result = await window.nexoraDesktop.setStartAtLogin(Boolean(value))
        if (!result?.ok) throw new Error(result?.error || 'Windows could not update the startup setting.')
        setStartup(current => ({ ...current, openAtLogin: Boolean(value) }))
        onNotice(value ? 'Nexora will open when you sign in to Windows.' : 'Nexora will no longer open automatically.')
      } catch (error) { onNotice(error.message || 'Could not update startup settings.') }
      finally { setLoginSettingBusy(false) }
      return
    }
    setStartup(current => ({ ...current, [key]: value }))
  }

  const panelTitle = {
    control: 'Control Center', theme: 'Live Theme Studio', history: 'Recent History',
    notifications: 'Notification Center', widgets: 'Widgets', layout: 'App Layout',
    privacy: 'Privacy Center', startup: 'Startup Experience'
  }[panel]

  const content = <div className="nexora-desktop-experience" style={{ position: "fixed", inset: 0, zIndex: 2147483000, pointerEvents: "none", isolation: "isolate" }}>
    <div className="nexora-desktop-launcher" style={{ position: "fixed", display: "flex", visibility: "visible", opacity: 1, top: 14, right: 18, zIndex: 2147483001, pointerEvents: "auto", alignItems: "center", gap: 5, padding: 5, border: "1px solid #ffffff30", borderRadius: 12, background: "#11131ef5", boxShadow: "0 12px 35px #000b", backdropFilter: "blur(16px)" }}>
      <button type="button" onClick={() => { setCommandOpen(true); setPanel('') }} title="Command palette · Ctrl+K"><Command size={16}/><span>Quick Search</span><kbd>Ctrl K</kbd></button>
      <button type="button" onClick={() => setPanel(current => current === 'control' ? '' : 'control')} title="Control Center"><Settings2 size={17}/></button>
      <button type="button" onClick={() => setPanel(current => current === 'notifications' ? '' : 'notifications')} title="Notifications"><Bell size={17}/>{(unreadTotal + notifications.length) > 0 && <i>{Math.min(99, unreadTotal + notifications.length)}</i>}</button>
      <button type="button" onClick={() => setPanel(current => current === 'widgets' ? '' : 'widgets')} title="Widgets"><LayoutDashboard size={17}/></button>
      <button type="button" onClick={() => setPanel(current => current === 'startup' ? '' : 'startup')} title="Startup Experience"><Monitor size={17}/><span>Startup</span></button>
    </div>

    {panel && <section className="nexora-desktop-panel" style={{ position: "fixed", display: "block", visibility: "visible", top: 60, right: 18, zIndex: 2147483002, pointerEvents: "auto" }} role="dialog" aria-label={panelTitle}>
      <header className="nexora-desktop-panel-header"><div><span>APP-WIDE EXPERIENCE</span><h2>{panelTitle}</h2></div><button type="button" onClick={() => setPanel('')} aria-label="Close panel"><X size={18}/></button></header>
      {panel === 'control' && <div className="nexora-desktop-panel-grid">
        <button type="button" onClick={() => openSettings('voice')}><Mic size={18}/><strong>Voice & Audio</strong><small>Devices and microphone</small></button>
        <button type="button" onClick={() => setPanel('theme')}><Palette size={18}/><strong>Appearance</strong><small>Themes and motion</small></button>
        <button type="button" onClick={() => setPanel('layout')}><PanelLeft size={18}/><strong>App Layout</strong><small>Density and sidebars</small></button>
        <button type="button" onClick={() => setPanel('privacy')}><ShieldCheck size={18}/><strong>Privacy</strong><small>Account visibility</small></button>
        <button type="button" onClick={() => setPanel('notifications')}><Bell size={18}/><strong>Notifications</strong><small>{unreadTotal} unread DMs</small></button>
        <button type="button" onClick={() => setPanel('startup')}><Monitor size={18}/><strong>Startup</strong><small>Launch preferences</small></button>
        {joinedVoiceChannelId && <>
          <button type="button" onClick={toggleVoiceMic}><Mic size={18}/><strong>{voiceMicMuted ? 'Unmute' : 'Mute'}</strong><small>Microphone</small></button>
          <button type="button" onClick={toggleVoiceDeafen}><VolumeX size={18}/><strong>{voiceDeafened ? 'Undeafen' : 'Deafen'}</strong><small>Voice output</small></button>
        </>}
        <div className="nexora-desktop-control-status"><span>ACTIVE SERVER</span><strong>{activeCommunity?.name || 'Nexora Home'}</strong><small>{communities.length} servers · {friends.length} friends · {totalFriendsOnline} online</small></div>
      </div>}

      {panel === 'theme' && <div className="nexora-desktop-panel-section">
        <p>Preview and apply your app theme instantly. Theme preferences stay on this device.</p>
        <div className="nexora-desktop-theme-grid">{THEMES.map(theme => <button type="button" key={theme.id} className={appearanceSettings.theme === theme.id ? 'active' : ''} onClick={() => updateAppearance('theme', theme.id)}><i style={{ background: theme.color }}/><strong>{theme.label}</strong>{appearanceSettings.theme === theme.id && <Check size={14}/>}</button>)}</div>
        <label className="nexora-desktop-setting-row"><span><strong>Motion effect</strong><small>Subtle animated app background</small></span><select value={appearanceSettings.motion || 'none'} onChange={event => updateAppearance('motion', event.target.value)}><option value="none">Off</option><option value="aurora">Aurora</option><option value="pulse">Pulse</option><option value="gradient">Gradient</option></select></label>
        <label className="nexora-desktop-setting-row"><span><strong>Animation speed</strong><small>Adjust interface motion</small></span><select value={appearanceSettings.motionSpeed || 'normal'} onChange={event => updateAppearance('motionSpeed', event.target.value)}><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>
        {isNexoraPlusMax ? <><label className="nexora-desktop-setting-row"><span><strong>Accent color</strong><small>Plus Max customization</small></span><input type="color" value={appearanceSettings.accent || '#8b7cff'} onChange={event => updateAppearance('accent', event.target.value)}/></label><label className="nexora-desktop-setting-row"><span><strong>Background color</strong><small>Plus Max customization</small></span><input type="color" value={appearanceSettings.background || '#171824'} onChange={event => updateAppearance('background', event.target.value)}/></label></> : <div className="nexora-desktop-locked"><Lock size={15}/> Custom accent and background colors remain Plus Max features.</div>}
        <button type="button" className="nexora-desktop-secondary" onClick={() => updateAppearance('theme', 'dark')}>Reset to Dark</button>
      </div>}

      {panel === 'layout' && <div className="nexora-desktop-panel-section">
        <p>Choose how much space Nexora gives to messages, sidebars and panels.</p>
        <div className="nexora-desktop-layout-presets">{[['focused','Focused','Compact chat, hidden member list'],['balanced','Balanced','Default Nexora layout'],['spacious','Spacious','More breathing room']].map(([id,label,detail]) => <button type="button" key={id} className={(id === 'focused' ? density === 'compact' && hideMembers && wideChat : id === 'balanced' ? density === 'comfortable' && !hideMembers : density === 'spacious') ? 'active' : ''} onClick={() => setLayoutPreset(id)}><strong>{label}</strong><small>{detail}</small></button>)}</div>
        <label className="nexora-desktop-setting-row"><span><strong>Hide member list</strong><small>Give the chat more room</small></span><input type="checkbox" checked={hideMembers} onChange={event => setHideMembers(event.target.checked)}/></label>
        <label className="nexora-desktop-setting-row"><span><strong>Wide chat</strong><small>Expand the conversation area</small></span><input type="checkbox" checked={wideChat} onChange={event => setWideChat(event.target.checked)}/></label>
        <label className="nexora-desktop-setting-row"><span><strong>Interface density</strong><small>Spacing between interface elements</small></span><select value={density} onChange={event => setDensity(event.target.value)}><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="spacious">Spacious</option></select></label>
        <label className="nexora-desktop-width-control"><span><strong>Server sidebar width</strong><small>{channelWidth}px</small></span><input type="range" min="190" max="340" step="10" value={channelWidth} onChange={event => setChannelWidth(Number(event.target.value))}/></label>
        <label className="nexora-desktop-width-control"><span><strong>Member sidebar width</strong><small>{memberWidth}px</small></span><input type="range" min="170" max="300" step="10" value={memberWidth} onChange={event => setMemberWidth(Number(event.target.value))}/></label>
      </div>}

      {panel === 'notifications' && <div className="nexora-desktop-panel-section">
        <div className="nexora-desktop-notification-summary"><strong>{unreadTotal} unread direct messages</strong><span>{notifications.length} recent desktop alerts on this device</span></div>
        <div className="nexora-desktop-notification-prefs">{[['desktopNotifications','Desktop notifications'],['directMessages','Direct messages'],['serverMessages','Server messages'],['mentions','Mentions'],['friendRequests','Friend requests'],['messageSounds','Message sounds']].map(([key,label]) => <label key={key}><span>{label}</span><input type="checkbox" checked={Boolean(notificationSettings[key])} onChange={event => updateNotificationSetting(key,event.target.checked)}/></label>)}</div>
        <div className="nexora-desktop-filter-row"><strong>Recent alerts</strong><select value={notificationFilter} onChange={event => setNotificationFilter(event.target.value)}><option value="all">All</option><option value="dm">Direct messages</option><option value="mention">Mentions</option><option value="message">Server messages</option></select></div>
        <div className="nexora-desktop-notification-list">{notifications.filter(item => notificationFilter === 'all' || item.kind === notificationFilter).slice(0,25).map(item => <button type="button" className="nexora-desktop-notification-item" key={item.id} onClick={() => { if (item.conversationId) openConversation(dmConversations.find(row => row.id === item.conversationId)); else if (item.channelId) { setHomeMode(false); setMainView('channels'); setActiveChannel?.(item.channelId); setPanel('') } }}><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.at).toLocaleString()}</small></button>)}{notifications.length === 0 && <div className="nexora-desktop-empty">New alerts will appear here while Nexora is open.</div>}</div>
        <button type="button" className="nexora-desktop-secondary" onClick={() => { setNotifications([]); safeWrite(storageKey + ':notifications', []) }}>Clear local notification history</button>
      </div>}

      {panel === 'history' && <div className="nexora-desktop-panel-section"><p>Recently opened places in Nexora on this device.</p><div className="nexora-desktop-history-list">{history.map((item,index) => <button type="button" key={item.at + ':' + index} onClick={() => { if (item.view === 'friends' || item.view === 'dm' || item.view === 'discover') setHomeMode(true); else setHomeMode(false); setMainView(item.view); if (item.view === 'dm' && item.conversationId) openConversation(dmConversations.find(row => row.id === item.conversationId)); setPanel('') }}><span><strong>{item.label}</strong><small>{item.community || 'Nexora'} · {new Date(item.at).toLocaleString()}</small></span><ChevronRight size={15}/></button>)}{history.length === 0 && <div className="nexora-desktop-empty">Your recent sections will appear here.</div>}</div><button type="button" className="nexora-desktop-secondary" onClick={() => { setHistory([]); safeWrite(storageKey + ':history', []) }}>Clear history on this device</button></div>}

      {panel === 'widgets' && <div className="nexora-desktop-panel-section"><p>Choose the widgets to show in your Nexora desktop panel.</p><div className="nexora-desktop-widget-grid">
        <label className={widgets.clock ? 'enabled' : ''}><Clock3 size={17}/><span><strong>Clock</strong><small>{new Date(now).toLocaleTimeString()}</small></span><input type="checkbox" checked={widgets.clock} onChange={event => setWidgets(current => ({ ...current, clock:event.target.checked }))}/></label>
        <label className={widgets.calendar ? 'enabled' : ''}><CalendarDays size={17}/><span><strong>Calendar</strong><small>{new Date(now).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</small></span><input type="checkbox" checked={widgets.calendar} onChange={event => setWidgets(current => ({ ...current, calendar:event.target.checked }))}/></label>
        <label className={widgets.friends ? 'enabled' : ''}><Users size={17}/><span><strong>Friends</strong><small>{friends.length} friends · {totalFriendsOnline} online</small></span><input type="checkbox" checked={widgets.friends} onChange={event => setWidgets(current => ({ ...current, friends:event.target.checked }))}/></label>
        <label className={widgets.activity ? 'enabled' : ''}><Activity size={17}/><span><strong>Activity</strong><small>{activeCommunity?.name || 'Nexora Home'}</small></span><input type="checkbox" checked={widgets.activity} onChange={event => setWidgets(current => ({ ...current, activity:event.target.checked }))}/></label>
      </div><div className="nexora-desktop-widget-preview">{widgets.clock && <div><Clock3 size={17}/><strong>{new Date(now).toLocaleTimeString()}</strong></div>}{widgets.calendar && <div><CalendarDays size={17}/><strong>{new Date(now).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}</strong></div>}{widgets.friends && <div><Users size={17}/><strong>{totalFriendsOnline} friends online</strong></div>}{widgets.activity && <div><Activity size={17}/><strong>{activeCommunity?.name || 'Nexora Home'}</strong></div>}</div></div>}

      {panel === 'privacy' && <div className="nexora-desktop-panel-section"><p>Quick access to the privacy controls already connected to your Nexora account.</p><div className="nexora-desktop-privacy-card"><span><ShieldCheck size={18}/><strong>Account privacy</strong></span><small>{blockedCount} blocked accounts on your list</small><label><span>Friend requests</span><select value={privacySettings.friend_request_policy || 'everyone'} onChange={event => savePrivacySettings({ ...privacySettings, friend_request_policy:event.target.value })}><option value="everyone">Everyone</option><option value="nobody">Nobody</option></select></label><label><span>Direct messages</span><select value={privacySettings.dm_policy || 'everyone'} onChange={event => savePrivacySettings({ ...privacySettings, dm_policy:event.target.value })}><option value="everyone">Everyone</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select></label><button type="button" onClick={() => openSettings('privacy')}>Open full Privacy & Safety settings <ChevronRight size={14}/></button></div><div className="nexora-desktop-locked"><Lock size={15}/> Privacy changes use Nexora's existing account security policies.</div></div>}

      {panel === 'startup' && <div className="nexora-desktop-panel-section"><p>Control how Nexora appears when you open the desktop app.</p><label className="nexora-desktop-setting-row"><span><strong>Startup animation</strong><small>Show the Nexora splash when the app opens</small></span><input type="checkbox" checked={startup.animation} onChange={event => updateStartup('animation',event.target.checked)}/></label><label className="nexora-desktop-setting-row"><span><strong>Launch at Windows sign-in</strong><small>Open Nexora when you sign in to Windows</small></span><input type="checkbox" checked={startup.openAtLogin} disabled={loginSettingBusy || typeof window.nexoraDesktop?.setStartAtLogin !== 'function'} onChange={event => updateStartup('openAtLogin',event.target.checked)}/></label>{typeof window.nexoraDesktop?.setStartAtLogin !== 'function' && <div className="nexora-desktop-locked">Automatic Windows startup is available in the installed desktop build.</div>}<div className="nexora-desktop-startup-preview"><Sparkles size={20}/><strong>Nexora</strong><small>Desktop experience</small></div><button type="button" className="nexora-desktop-secondary" onClick={() => { setStartupVisible(false); window.requestAnimationFrame(() => setStartupVisible(true)); setPanel('') }}><Sparkles size={15}/> Preview startup animation now</button></div>}
    </section>}

    {floatWindows.map(item => <FloatingWindow key={item.type} windowItem={item} onClose={() => closeFloat(item.type)}>
      {item.type === 'notes' ? <><textarea value={notes} onChange={event => setNotes(event.target.value)} placeholder="Write a quick note…"/><small>Saved automatically on this device.</small></> : item.type === 'friends' ? <div className="nexora-desktop-float-friends">{friends.slice(0,30).map(id => { const member=allMembers.find(row=>row.id===id); const conversation=dmConversations.find(row=>[row.user_one,row.user_two].includes(id)); return member ? <button type="button" key={id} onClick={() => openConversation(conversation)}><span>{member.display_name || 'Nexora friend'}</span><small>{member.status || 'offline'}</small></button> : null })}{friends.length===0 && <p>No friends to show yet.</p>}</div> : item.type === 'dms' ? <div className="nexora-desktop-float-friends">{dmConversations.slice(0,30).map(conversation => { const otherId=conversation.user_one===userId?conversation.user_two:conversation.user_one; const member=allMembers.find(row=>row.id===otherId); return <button type="button" key={conversation.id} onClick={() => openConversation(conversation)}><span>{member?.display_name || 'Direct conversation'}</span><small>{Number(dmUnreadCounts[conversation.id])>0 ? dmUnreadCounts[conversation.id]+' unread' : 'Open conversation'}</small></button> })}{dmConversations.length===0 && <p>No direct conversations yet.</p>}</div> : item.type === 'servers' ? <div className="nexora-desktop-float-friends">{communities.map(community => <button type="button" key={community.id} onClick={() => { setActiveCommunityId(community.id); setHomeMode(false); setMainView('channels'); closeFloat('servers') }}><span>{community.name}</span><small>{community.id===activeCommunityId?'Current server':'Open server'}</small></button>)}{communities.length===0 && <p>No servers joined yet.</p>}</div> : <div className="nexora-desktop-float-friends"><strong>{VIEW_LABELS[mainView] || mainView}</strong><small>Current section</small><strong>{activeCommunity?.name || 'Nexora Home'}</strong><small>{communities.length} joined communities</small></div>}
    </FloatingWindow>)}

    {commandOpen && <div className="nexora-desktop-command-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setCommandOpen(false) }}><section className="nexora-desktop-command" role="dialog" aria-modal="true" aria-label="Nexora command palette"><div className="nexora-desktop-command-search"><Search size={19}/><input className="nexora-desktop-command-input" value={commandQuery} onChange={event => { setCommandQuery(event.target.value); setCommandIndex(0) }} onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setCommandIndex(index => Math.min(filteredCommands.length-1,index+1)) } if (event.key === 'ArrowUp') { event.preventDefault(); setCommandIndex(index => Math.max(0,index-1)) } if (event.key === 'Enter') { event.preventDefault(); runCommand(filteredCommands[commandIndex]) } }} placeholder="Search pages, settings and actions…"/><kbd>ESC</kbd></div><div className="nexora-desktop-command-results">{filteredCommands.map((item,index) => { const Icon=item.icon; return <button type="button" key={item.id} className={index===commandIndex?'active':''} onMouseEnter={()=>setCommandIndex(index)} onClick={()=>runCommand(item)}><Icon size={17}/><span><strong>{item.label}</strong><small>{item.hint}</small></span><ChevronRight size={15}/></button> })}{filteredCommands.length===0 && <div className="nexora-desktop-empty">No commands match your search.</div>}</div><footer><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Ctrl K</kbd> Toggle</span></footer></section></div>}

    {startupVisible && <div className="nexora-desktop-splash"><div><span>N.</span><strong>NEXORA</strong><small>YOUR SPACE. YOUR COMMUNITY.</small></div></div>}

    <div className="nexora-desktop-float-launcher" style={{ position: "fixed", display: "flex", visibility: "visible", opacity: 1, right: 18, bottom: 18, zIndex: 2147483001, pointerEvents: "auto", alignItems: "center", gap: 5, padding: 5, border: "1px solid #ffffff30", borderRadius: 12, background: "#11131ef5", boxShadow: "0 12px 35px #000b", backdropFilter: "blur(16px)" }}>
      <button type="button" title="Quick Notes" onClick={() => openFloat('notes')}><Plus size={16}/> Note</button>
      <button type="button" title="Floating friends panel" onClick={() => openFloat('friends')}><Users size={16}/></button>
      <button type="button" title="Floating direct messages" onClick={() => openFloat('dms')}><Bell size={16}/></button>
      <button type="button" title="Floating servers list" onClick={() => openFloat('servers')}><LayoutDashboard size={16}/></button>
      <button type="button" title="App activity panel" onClick={() => openFloat('activity')}><Activity size={16}/></button>
      <button type="button" title="Recent history" onClick={() => setPanel('history')}><History size={16}/></button>
      <button type="button" title="Privacy Center" onClick={() => setPanel('privacy')}><ShieldCheck size={16}/></button>
      <button type="button" title="Startup Experience" onClick={() => setPanel('startup')}><Monitor size={16}/></button>
    </div>
  </div>

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null
}
