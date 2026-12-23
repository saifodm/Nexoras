import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, CalendarDays, Download, RefreshCw, ShieldCheck, Users, Video, CheckCircle2 } from 'lucide-react'
import './NexoraCommunitySuite.css'

const emptyOnboarding = { welcome_title: 'Welcome to our community', welcome_message: '', rules: [], require_rules_acceptance: true }
const dateTimeLocal = value => {
  const date = value ? new Date(value) : new Date(Date.now() + 60 * 60 * 1000)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function NexoraCommunitySuite({ supabase, communityId, communityName, canManage, voiceStatus = 'disconnected', joinedVoiceChannelId, voiceMemberCount = 0, liveShareCount = 0, microphoneMuted = false, deafened = false, onNotice, onOpenAutoMod }) {
  const [tab, setTab] = useState('onboarding')
  const [loading, setLoading] = useState(false)
  const [onboarding, setOnboarding] = useState(emptyOnboarding)
  const [rulesDraft, setRulesDraft] = useState('')
  const [savingOnboarding, setSavingOnboarding] = useState(false)
  const [events, setEvents] = useState([])
  const [rsvps, setRsvps] = useState({})
  const [eventDraft, setEventDraft] = useState({ title: '', description: '', starts_at: dateTimeLocal(), ends_at: '', location: '' })
  const [savingEvent, setSavingEvent] = useState(false)
  const [backups, setBackups] = useState([])
  const [backupLabel, setBackupLabel] = useState('Manual backup')
  const [busyBackupId, setBusyBackupId] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [automodSettings, setAutomodSettings] = useState(null)
  const [automodEvents, setAutomodEvents] = useState([])
  const [currentUserId, setCurrentUserId] = useState(null)
  const [onboardingComplete, setOnboardingComplete] = useState(false)

  const notify = message => onNotice?.(message)
  const loadOnboarding = useCallback(async () => {
    const { data: userResult } = await supabase.auth.getUser()
    const userId = userResult?.user?.id || null
    setCurrentUserId(userId)
    const { data: completion } = userId ? await supabase.from('nexora_community_onboarding_completions').select('accepted_rules_at').eq('community_id', communityId).eq('user_id', userId).maybeSingle() : { data: null }
    setOnboardingComplete(Boolean(completion?.accepted_rules_at))
    const { data, error } = await supabase.from('nexora_community_onboarding').select('*').eq('community_id', communityId).maybeSingle()
    if (error) { notify('Could not load onboarding settings: ' + error.message); return }
    const next = { ...emptyOnboarding, ...(data || {}) }
    setOnboarding(next)
    setRulesDraft((next.rules || []).join('\n'))
  }, [supabase, communityId])
  const loadEvents = useCallback(async () => {
    const { data, error } = await supabase.from('nexora_community_events').select('id,title,description,starts_at,ends_at,location,channel_id,created_at').eq('community_id', communityId).order('starts_at', { ascending: true }).limit(100)
    if (error) { notify('Could not load events: ' + error.message); return }
    setEvents(data || [])
    const ids = (data || []).map(event => event.id)
    if (ids.length) {
      const result = await supabase.from('nexora_community_event_rsvps').select('event_id,user_id,response').in('event_id', ids)
      if (!result.error) {
        const mine = {}
        for (const row of result.data || []) if (row.user_id) mine[row.event_id + ':' + row.user_id] = row.response
        setRsvps(mine)
      }
    } else setRsvps({})
  }, [supabase, communityId])
  const loadBackups = useCallback(async () => {
    const { data, error } = await supabase.from('nexora_community_backups').select('id,label,created_at,snapshot').eq('community_id', communityId).order('created_at', { ascending: false }).limit(30)
    if (error) { notify('Could not load backups: ' + error.message); return }
    setBackups(data || [])
  }, [supabase, communityId])
  const loadAutomod = useCallback(async () => {
    const [settings, events] = await Promise.all([
      supabase.from('nexora_automod_settings').select('block_invites,block_external_links,block_banned_words,anti_spam,max_messages_per_10_seconds,block_mass_mentions,max_mentions_per_message').eq('community_id', communityId).maybeSingle(),
      supabase.from('nexora_automod_events').select('id,rule_key,reason,created_at').eq('community_id', communityId).order('created_at', { ascending: false }).limit(12)
    ])
    if (settings.error || events.error) { notify('Could not load AutoMod overview: ' + (settings.error || events.error).message); return }
    setAutomodSettings(settings.data || {})
    setAutomodEvents(events.data || [])
  }, [supabase, communityId])
  const loadAnalytics = useCallback(async () => {
    const { data, error } = await supabase.rpc('nexora_community_get_suite_analytics', { _community_id: communityId })
    if (error) { notify('Could not load analytics: ' + error.message); return }
    setAnalytics(data || {})
  }, [supabase, communityId])
  const refresh = useCallback(async () => {
    if (!communityId) return
    setLoading(true)
    await Promise.all([loadOnboarding(), loadEvents(), ...(canManage ? [loadBackups(), loadAnalytics(), loadAutomod()] : [])])
    setLoading(false)
  }, [communityId, canManage, loadOnboarding, loadEvents, loadBackups, loadAnalytics, loadAutomod])
  useEffect(() => { refresh() }, [refresh])

  async function saveOnboarding(event) {
    event.preventDefault()
    const rules = [...new Set(rulesDraft.split('\n').map(rule => rule.trim()).filter(Boolean))].slice(0, 20)
    setSavingOnboarding(true)
    const { error } = await supabase.rpc('nexora_community_save_onboarding', {
      _community_id: communityId, _welcome_title: onboarding.welcome_title,
      _welcome_message: onboarding.welcome_message, _rules: rules,
      _require_rules_acceptance: onboarding.require_rules_acceptance
    })
    setSavingOnboarding(false)
    if (error) notify('Could not save onboarding: ' + error.message)
    else { setOnboarding(current => ({ ...current, rules })); notify('Onboarding settings saved.') }
  }
  async function completeOnboarding() {
    const { error } = await supabase.rpc('nexora_community_complete_onboarding', { _community_id: communityId })
    if (error) notify('Could not record onboarding: ' + error.message)
    else { setOnboardingComplete(true); notify('Rules acknowledgement saved.') }
  }
  async function createEvent(event) {
    event.preventDefault()
    setSavingEvent(true)
    const { error } = await supabase.rpc('nexora_community_create_event', {
      _community_id: communityId, _title: eventDraft.title, _description: eventDraft.description,
      _starts_at: new Date(eventDraft.starts_at).toISOString(),
      _ends_at: eventDraft.ends_at ? new Date(eventDraft.ends_at).toISOString() : null,
      _location: eventDraft.location, _channel_id: null
    })
    setSavingEvent(false)
    if (error) notify('Could not create event: ' + error.message)
    else { setEventDraft({ title: '', description: '', starts_at: dateTimeLocal(), ends_at: '', location: '' }); notify('Community event created.'); await loadEvents() }
  }
  async function rsvp(eventId, response) {
    const { error } = await supabase.rpc('nexora_community_rsvp_event', { _event_id: eventId, _response: response })
    if (error) notify('Could not save RSVP: ' + error.message)
    else { notify(response === 'going' ? 'You are marked as going.' : 'You are marked as interested.'); await loadEvents() }
  }
  async function saveAdvancedAutoMod() {
    const { error } = await supabase.rpc('nexora_automod_save_advanced_settings', {
      _community_id: communityId,
      _block_mass_mentions: Boolean(automodSettings?.block_mass_mentions),
      _max_mentions_per_message: Number(automodSettings?.max_mentions_per_message) || 5
    })
    if (error) notify('Could not save advanced AutoMod: ' + error.message)
    else notify('Mass-mention protection saved.')
  }
  async function createBackup() {
    setBusyBackupId('create')
    const { data, error } = await supabase.rpc('nexora_community_create_backup', { _community_id: communityId, _label: backupLabel })
    setBusyBackupId('')
    if (error) notify('Could not create backup: ' + error.message)
    else { notify('Backup saved.'); await loadBackups() }
  }
  async function restoreBackup(id) {
    if (!window.confirm('Restore missing categories and channels from this backup? Existing channels will not be deleted or overwritten.')) return
    setBusyBackupId(id)
    const { data, error } = await supabase.rpc('nexora_community_restore_backup', { _backup_id: id })
    setBusyBackupId('')
    if (error) notify('Restore failed: ' + error.message)
    else { notify('Restore complete. ' + Number(data || 0) + ' items added. Existing channels were preserved.'); await loadAnalytics() }
  }
  function downloadBackup(backup) {
    const blob = new Blob([JSON.stringify(backup.snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'nexora-' + communityName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-backup-' + new Date(backup.created_at).toISOString().slice(0, 10) + '.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const tabs = [
    ['onboarding', 'Onboarding', Users], ['events', 'Events', CalendarDays],
    ...(canManage ? [['automod', 'AutoMod', ShieldCheck], ['backups', 'Backups', Download], ['analytics', 'Analytics', Activity]] : []),
    ['voice', 'Voice & streaming', Video]
  ]
  const upcoming = useMemo(() => events.filter(event => new Date(event.starts_at).getTime() >= Date.now()), [events])

  return <section className="nexora-community-suite">
    <div className="nexora-suite-heading"><div><span>COMMUNITY TOOLS</span><h1>Community Suite</h1><p>Onboarding, events, backups, insights and voice diagnostics for {communityName || 'this community'}.</p></div><button type="button" onClick={refresh} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    <nav className="nexora-suite-tabs">{tabs.map(([key,label,Icon]) => <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={15}/>{label}</button>)}</nav>
    {loading && <p className="nexora-suite-muted">Refreshing community tools…</p>}
    {tab === 'onboarding' && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>Welcome experience</h2><p>Configure the welcome copy and rules members should read.</p></div><span className="nexora-suite-tag">SERVER SETUP</span></div>
      {canManage ? <form onSubmit={saveOnboarding} className="nexora-suite-form">
        <label>WELCOME TITLE<input value={onboarding.welcome_title} maxLength={100} onChange={e => setOnboarding(v => ({...v,welcome_title:e.target.value}))}/></label>
        <label>WELCOME MESSAGE<textarea value={onboarding.welcome_message} maxLength={1500} rows={4} onChange={e => setOnboarding(v => ({...v,welcome_message:e.target.value}))}/></label>
        <label>COMMUNITY RULES <small>One rule per line, up to 20 rules.</small><textarea value={rulesDraft} rows={6} onChange={e => setRulesDraft(e.target.value)} placeholder={'Be respectful\nKeep conversations on topic'}/></label>
        <label className="nexora-suite-toggle"><span><strong>Require rules acknowledgement</strong><small>Store a member's acknowledgement when they complete onboarding.</small></span><input type="checkbox" checked={onboarding.require_rules_acceptance} onChange={e => setOnboarding(v => ({...v,require_rules_acceptance:e.target.checked}))}/></label>
        <button type="submit" disabled={savingOnboarding}>{savingOnboarding ? 'Saving…' : 'Save onboarding'}</button>
      </form> : <div className="nexora-suite-readonly"><h3>{onboarding.welcome_title}</h3><p>{onboarding.welcome_message || 'Welcome to the community.'}</p><ol>{(onboarding.rules || []).map((rule,index) => <li key={index}>{rule}</li>)}</ol></div>}
      {onboarding.require_rules_acceptance && <div className="nexora-suite-ack">{onboardingComplete ? <><CheckCircle2 size={17}/> Rules acknowledgement recorded for this account.</> : <><span>Have you read the rules?</span><button type="button" onClick={completeOnboarding} disabled={!currentUserId}>I have read the rules</button></>}</div>}
      <p className="nexora-suite-muted">Acknowledgements are saved per member. The current join flow is not blocked; mandatory pre-join gating requires a separate invite/join-flow change.</p>
    </div>}
    {tab === 'events' && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>Community events</h2><p>Schedule meetups and let members RSVP.</p></div><span className="nexora-suite-tag">{upcoming.length} UPCOMING</span></div>
      {canManage && <form className="nexora-suite-form nexora-suite-event-form" onSubmit={createEvent}>
        <label>EVENT TITLE<input required maxLength={120} value={eventDraft.title} onChange={e => setEventDraft(v => ({...v,title:e.target.value}))} placeholder="Community game night"/></label>
        <label>DESCRIPTION<textarea rows={2} maxLength={3000} value={eventDraft.description} onChange={e => setEventDraft(v => ({...v,description:e.target.value}))}/></label>
        <div className="nexora-suite-grid"><label>STARTS<input type="datetime-local" required value={eventDraft.starts_at} onChange={e => setEventDraft(v => ({...v,starts_at:e.target.value}))}/></label><label>ENDS (OPTIONAL)<input type="datetime-local" value={eventDraft.ends_at} onChange={e => setEventDraft(v => ({...v,ends_at:e.target.value}))}/></label></div>
        <label>LOCATION / VOICE ROOM<input maxLength={160} value={eventDraft.location} onChange={e => setEventDraft(v => ({...v,location:e.target.value}))} placeholder="General voice"/></label>
        <button type="submit" disabled={savingEvent}>{savingEvent ? 'Creating…' : 'Create event'}</button>
      </form>}
      <div className="nexora-suite-event-list">{events.map(event => <article key={event.id}><div className="nexora-suite-event-date"><strong>{new Date(event.starts_at).toLocaleDateString(undefined,{day:'2-digit'})}</strong><span>{new Date(event.starts_at).toLocaleDateString(undefined,{month:'short'})}</span></div><div className="nexora-suite-event-copy"><h3>{event.title}</h3><p>{event.description || 'No description provided.'}</p><small>{new Date(event.starts_at).toLocaleString()} {event.location ? ' · ' + event.location : ''}</small></div><div className="nexora-suite-event-actions"><button type="button" aria-pressed={rsvps[event.id + ':' + currentUserId] === 'going'} onClick={() => rsvp(event.id,'going')}>Going {rsvps[event.id + ':' + currentUserId] === 'going' ? '✓' : ''}</button><button type="button" aria-pressed={rsvps[event.id + ':' + currentUserId] === 'interested'} onClick={() => rsvp(event.id,'interested')}>Interested {rsvps[event.id + ':' + currentUserId] === 'interested' ? '✓' : ''}</button></div></article>)}{!events.length && <p className="nexora-suite-muted">No events yet.</p>}</div>
    </div>}
    {tab === 'automod' && canManage && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>AutoMod overview</h2><p>Review the protections already configured for this community.</p></div><span className="nexora-suite-tag">EXISTING RULE ENGINE</span></div>
      <div className="nexora-suite-metrics">{[['Invite links',automodSettings?.block_invites],['External links',automodSettings?.block_external_links],['Blocked words',automodSettings?.block_banned_words],['Anti-spam',automodSettings?.anti_spam]].map(([label,enabled]) => <article key={label}><strong>{enabled ? 'On' : 'Off'}</strong><span>{label}</span></article>)}</div>
      <p className="nexora-suite-muted">Spam threshold: {automodSettings?.max_messages_per_10_seconds || 6} messages per 10 seconds. Existing message filtering remains in place.</p>
      <div className="nexora-suite-advanced-rule"><label><span><strong>Block mass mentions</strong><small>Stop messages that contain too many @everyone, @here, or direct user mentions.</small></span><input type="checkbox" checked={Boolean(automodSettings?.block_mass_mentions)} onChange={e => setAutomodSettings(v => ({...v,block_mass_mentions:e.target.checked}))}/></label><label>MENTION LIMIT<input type="number" min="2" max="20" value={automodSettings?.max_mentions_per_message || 5} onChange={e => setAutomodSettings(v => ({...v,max_mentions_per_message:e.target.value}))}/></label><button type="button" className="nexora-suite-manage-button" onClick={saveAdvancedAutoMod}>Save advanced protection</button></div>
      <button type="button" className="nexora-suite-manage-button" onClick={onOpenAutoMod}>Open AutoMod rule settings</button>
      <div className="nexora-suite-event-list">{automodEvents.map(item => <article key={item.id}><div className="nexora-suite-backup-icon"><ShieldCheck size={18}/></div><div className="nexora-suite-event-copy"><h3>{String(item.rule_key || 'rule').replaceAll('_',' ')}</h3><p>{item.reason}</p><small>{new Date(item.created_at).toLocaleString()}</small></div></article>)}{!automodEvents.length && <p className="nexora-suite-muted">No AutoMod events have been recorded recently.</p>}</div>
    </div>}
    {tab === 'backups' && canManage && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>Server backups</h2><p>Save a snapshot of categories and channels. Restores add missing items without deleting existing content.</p></div><span className="nexora-suite-tag">ADMIN ONLY</span></div>
      <div className="nexora-suite-backup-create"><input value={backupLabel} maxLength={100} onChange={e => setBackupLabel(e.target.value)} aria-label="Backup label"/><button type="button" onClick={createBackup} disabled={busyBackupId === 'create'}>{busyBackupId === 'create' ? 'Creating…' : 'Create backup'}</button></div>
      <div className="nexora-suite-event-list">{backups.map(backup => <article key={backup.id}><div className="nexora-suite-backup-icon"><Download size={18}/></div><div className="nexora-suite-event-copy"><h3>{backup.label}</h3><small>{new Date(backup.created_at).toLocaleString()} · {(backup.snapshot?.channels || []).length} channels · {(backup.snapshot?.categories || []).length} categories</small></div><div className="nexora-suite-event-actions"><button type="button" onClick={() => downloadBackup(backup)}>Export</button><button type="button" onClick={() => restoreBackup(backup.id)} disabled={busyBackupId === backup.id}>{busyBackupId === backup.id ? 'Restoring…' : 'Restore'}</button></div></article>)}{!backups.length && <p className="nexora-suite-muted">No backups saved yet.</p>}</div>
    </div>}
    {tab === 'analytics' && canManage && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>Community analytics</h2><p>Current community totals and event engagement.</p></div><span className="nexora-suite-tag">LIVE QUERY</span></div>
      <div className="nexora-suite-metrics">{[['Members',analytics?.members],['Channels',analytics?.channels],['Upcoming events',analytics?.upcoming_events],['Event RSVPs',analytics?.event_rsvps],['Onboarding completions',analytics?.onboarding_completions]].map(([label,value]) => <article key={label}><strong>{Number(value || 0).toLocaleString()}</strong><span>{label}</span></article>)}</div>
      <p className="nexora-suite-muted">These are current totals, not historical growth charts. Counts refresh when you open this panel or press Refresh.</p>
    </div>}
    {tab === 'voice' && <div className="nexora-suite-panel">
      <div className="nexora-suite-section-title"><div><h2>Voice & streaming health</h2><p>Live diagnostics for the current client session.</p></div><span className="nexora-suite-tag">CLIENT STATUS</span></div>
      <div className="nexora-suite-voice-grid"><article><span>VOICE CONNECTION</span><strong className={voiceStatus === 'connected' ? 'good' : ''}>{voiceStatus || 'Unknown'}</strong></article><article><span>ACTIVE VOICE ROOM</span><strong>{joinedVoiceChannelId ? 'Connected to room' : 'Not in a voice room'}</strong></article><article><span>VOICE PARTICIPANTS</span><strong>{Number(voiceMemberCount || 0).toLocaleString()}</strong></article><article><span>LIVE SCREEN SHARES</span><strong>{Number(liveShareCount || 0).toLocaleString()}</strong></article><article><span>MICROPHONE</span><strong>{microphoneMuted ? 'Muted' : 'Unmuted'}</strong></article><article><span>AUDIO OUTPUT</span><strong>{deafened ? 'Deafened' : 'Enabled'}</strong></article><article><span>SCREEN SHARING API</span><strong>{typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia ? 'Supported by this client' : 'Unavailable in this client'}</strong></article><article><span>MICROPHONE API</span><strong>{typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia ? 'Available' : 'Unavailable'}</strong></article></div>
      <p className="nexora-suite-muted">Diagnostics do not request microphone or screen permissions. Existing voice connection and screen-share behavior is unchanged.</p>
    </div>}
  </section>
}
