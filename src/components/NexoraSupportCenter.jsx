import { useCallback, useEffect, useState } from 'react'
import { LifeBuoy, Send, RefreshCw, ShieldCheck, ToggleLeft, ToggleRight, MessageSquare, Clock3, CheckCircle2 } from 'lucide-react'

const DEFAULT_FLAGS = [
  ['theme_marketplace', 'Theme Marketplace', 'Controls availability of the Theme Marketplace'],
  ['cloud_media_gallery', 'Cloud Media Gallery', 'Controls availability of the Cloud Media Gallery'],
  ['premium_cosmetics', 'Premium cosmetics', 'Controls availability of premium profile cosmetics'],
  ['creator_tools', 'Creator tools', 'Controls availability of creator tools'],
  ['nexora_elevate', 'Nexora Elevate', 'Controls availability of Nexora Elevate'],
  ['new_community_creation', 'Community creation', 'Controls whether members can create new communities']
]

export default function NexoraSupportCenter({ supabase, userId, userRole = 'member', staffPermissions = {}, isAdminView = false, onNotice = () => {} }) {
  const canManageSupport = userRole === 'owner' || staffPermissions.support === true
  const canManageFlags = userRole === 'owner' || staffPermissions.features === true
  const isStaff = canManageSupport || canManageFlags
  const [tickets, setTickets] = useState([])
  const [flags, setFlags] = useState([])
  const [loading, setLoading] = useState(false)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [responses, setResponses] = useState({})
  const [filter, setFilter] = useState('open')

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    setLoading(true)
    const ticketQuery = supabase.from('nexora_support_tickets')
      .select('id,user_id,subject,message,status,priority,admin_response,assigned_to,created_at,updated_at')
      .order('created_at', { ascending: false }).limit(100)
    const [ticketResult, flagResult] = await Promise.all([
      isAdminView && canManageSupport ? ticketQuery : ticketQuery.eq('user_id', userId),
      isAdminView && canManageFlags
        ? supabase.from('nexora_platform_feature_flags').select('flag_key,enabled,description,updated_at').order('flag_key')
        : Promise.resolve({ data: [], error: null })
    ])
    if (ticketResult.error) onNotice('Could not load support tickets: ' + ticketResult.error.message)
    else setTickets(ticketResult.data || [])
    if (flagResult.error) onNotice('Could not load feature controls: ' + flagResult.error.message)
    else setFlags(flagResult.data || [])
    setLoading(false)
  }, [supabase, userId, userRole, staffPermissions, isAdminView])

  useEffect(() => { load() }, [load])

  async function submitTicket(event) {
    event.preventDefault()
    if (!subject.trim() || message.trim().length < 10 || busy) return
    setBusy(true)
    const { error } = await supabase.from('nexora_support_tickets').insert({
      user_id: userId, subject: subject.trim(), message: message.trim()
    })
    setBusy(false)
    if (error) { onNotice('Could not submit support request: ' + error.message); return }
    setSubject('')
    setMessage('')
    onNotice('Your support request has been submitted.')
    await load()
  }

  async function updateTicket(ticket, patch) {
    if (!canManageSupport || busy) return
    setBusy(true)
    const { error } = await supabase.from('nexora_support_tickets').update({
      ...patch, updated_at: new Date().toISOString()
    }).eq('id', ticket.id)
    setBusy(false)
    if (error) { onNotice('Could not update ticket: ' + error.message); return }
    onNotice('Support ticket updated.')
    await load()
  }

  async function toggleFlag(flag) {
    if (!canManageFlags || busy) return
    setBusy(true)
    const { error } = await supabase.from('nexora_platform_feature_flags').update({
      enabled: !flag.enabled, updated_by: userId, updated_at: new Date().toISOString()
    }).eq('flag_key', flag.flag_key)
    setBusy(false)
    if (error) { onNotice('Could not update feature flag: ' + error.message); return }
    setFlags(current => current.map(item => item.flag_key === flag.flag_key ? { ...item, enabled: !item.enabled } : item))
    onNotice(flag.enabled ? 'Feature flag disabled.' : 'Feature flag enabled.')
  }

  const visibleTickets = tickets.filter(ticket => filter === 'all' || ticket.status === filter)
  const ticketStatusLabel = status => status.replaceAll('_', ' ')

  return <section className="nexora-support-center">
    <header className="nexora-support-heading">
      <div><span className="nexora-support-eyebrow">NEXORA OPERATIONS</span><h2>{isAdminView ? 'Support & Feature Controls' : 'Nexora Support'}</h2><p>{isAdminView ? 'Manage member requests and platform rollout settings.' : 'Send a request to the Nexora team and follow its progress.'}</p></div>
      <button type="button" className="nexora-support-refresh" onClick={load} disabled={loading}><RefreshCw size={15}/>{loading ? 'Refreshing…' : 'Refresh'}</button>
    </header>

    {isAdminView && isStaff && <>
      {canManageFlags && <section className="nexora-support-panel">
        <div className="nexora-support-panel-title"><ShieldCheck size={18}/><div><h3>Platform feature controls</h3><p>Live rollout controls for shipped surfaces. Marketplace, Gallery, Cosmetics, Elevate and community creation are enforced in the app. Creator Tools remains reserved until its member-facing module ships.</p></div></div>
        <div className="nexora-support-flags">
          {DEFAULT_FLAGS.map(([key, title, description]) => {
            const flag = flags.find(item => item.flag_key === key)
            return <article key={key} className="nexora-support-flag">
              <div><strong>{title}</strong><small>{flag?.description || description}</small></div>
              <button type="button" className={flag?.enabled ? 'enabled' : ''} disabled={!flag || !canManageFlags || busy} onClick={() => toggleFlag(flag)} title={!canManageFlags ? 'Feature Controls permission required' : 'Toggle feature flag'}>
                {flag?.enabled ? <ToggleRight size={25}/> : <ToggleLeft size={25}/>}<span>{flag ? flag.enabled ? 'Enabled' : 'Disabled' : 'Unavailable'}</span>
              </button>
            </article>
          })}
        </div>
      </section>}
      {canManageSupport && <section className="nexora-support-panel">
        <div className="nexora-support-panel-title"><LifeBuoy size={18}/><div><h3>Support inbox</h3><p>Review and respond to member support requests.</p></div></div>
        <div className="nexora-support-filters">
          {['open','in_progress','resolved','closed','all'].map(value => <button key={value} type="button" className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value === 'all' ? 'All tickets' : ticketStatusLabel(value)}</button>)}
        </div>
        <div className="nexora-support-ticket-list">
          {visibleTickets.map(ticket => <article className="nexora-support-ticket" key={ticket.id}>
            <div className="nexora-support-ticket-top"><div><strong>{ticket.subject}</strong><small>From {ticket.user_id.slice(0,8)} · {new Date(ticket.created_at).toLocaleString()}</small></div><span className={'status-' + ticket.status}>{ticketStatusLabel(ticket.status)}</span></div>
            <p>{ticket.message}</p>
            {ticket.admin_response && <blockquote><b>Team response</b>{ticket.admin_response}</blockquote>}
            <div className="nexora-support-ticket-actions">
              <select aria-label="Ticket status" value={ticket.status} disabled={busy} onChange={event => updateTicket(ticket, { status: event.target.value })}>
                <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
              </select>
              <input aria-label="Reply to ticket" placeholder="Write a team response…" value={responses[ticket.id] ?? ticket.admin_response ?? ''} onChange={event => setResponses(current => ({ ...current, [ticket.id]: event.target.value }))}/>
              <button type="button" disabled={busy || !(responses[ticket.id] ?? ticket.admin_response ?? '').trim()} onClick={() => updateTicket(ticket, { admin_response: (responses[ticket.id] ?? ticket.admin_response).trim(), status: 'in_progress' })}><Send size={14}/> Reply</button>
            </div>
          </article>)}
          {!loading && !visibleTickets.length && <div className="nexora-support-empty"><MessageSquare size={25}/><strong>No tickets in this view</strong><span>New member requests will appear here.</span></div>}
        </div>
      </section>}
    </>}

    {!isAdminView && <>
      <section className="nexora-support-panel">
        <div className="nexora-support-panel-title"><LifeBuoy size={18}/><div><h3>Contact support</h3><p>Describe the issue and the Nexora team will review your request.</p></div></div>
        <form className="nexora-support-form" onSubmit={submitTicket}>
          <label>Subject<input value={subject} onChange={event => setSubject(event.target.value)} minLength={4} maxLength={120} required placeholder="What do you need help with?"/></label>
          <label>Details<textarea value={message} onChange={event => setMessage(event.target.value)} minLength={10} maxLength={5000} required rows={5} placeholder="Explain what happened and what you expected…"/></label>
          <button type="submit" disabled={busy || subject.trim().length < 4 || message.trim().length < 10}><Send size={15}/>{busy ? 'Submitting…' : 'Submit support request'}</button>
        </form>
      </section>
      <section className="nexora-support-panel">
        <div className="nexora-support-panel-title"><Clock3 size={18}/><div><h3>Your requests</h3><p>Track the status of your support conversations.</p></div></div>
        <div className="nexora-support-ticket-list">
          {tickets.map(ticket => <article className="nexora-support-ticket" key={ticket.id}>
            <div className="nexora-support-ticket-top"><div><strong>{ticket.subject}</strong><small>{new Date(ticket.created_at).toLocaleString()}</small></div><span className={'status-' + ticket.status}>{ticketStatusLabel(ticket.status)}</span></div>
            <p>{ticket.message}</p>
            {ticket.admin_response && <blockquote><b>Nexora Support</b>{ticket.admin_response}</blockquote>}
          </article>)}
          {!loading && !tickets.length && <div className="nexora-support-empty"><CheckCircle2 size={25}/><strong>No support requests yet</strong><span>Requests you submit will appear here.</span></div>}
        </div>
      </section>
    </>}
  </section>
}
