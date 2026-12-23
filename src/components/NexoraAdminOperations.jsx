import { useEffect, useMemo, useState } from 'react'
import { Activity, Users, MessageCircle, Crown, Search, RefreshCw, Send, Megaphone, ShieldCheck, ArrowRight, TrendingUp } from 'lucide-react'

const METRICS = [
  { key: 'profiles', label: 'Registered members', icon: Users },
  { key: 'communities', label: 'Communities', icon: MessageCircle },
  { key: 'messages', label: 'Messages', icon: Activity },
  { key: 'memberships', label: 'Membership records', icon: Crown }
]

function StatCard({ metric, value, loading }) {
  const Icon = metric.icon
  return <article className="nexora-ops-stat"><span><Icon size={17}/></span><div><small>{metric.label}</small><strong>{loading ? '…' : Number(value || 0).toLocaleString()}</strong></div></article>
}

export default function NexoraAdminOperations({ supabase, userId, userRole, staffPermissions = {}, onNotice = () => {}, onOpenTab = () => {} }) {
  const [tab, setTab] = useState('analytics')
  const [loading, setLoading] = useState(false)
  const [counts, setCounts] = useState({})
  const [daily, setDaily] = useState([])
  const [members, setMembers] = useState([])
  const [memberSearch, setMemberSearch] = useState('')
  const [membersLoading, setMembersLoading] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [confirmBroadcast, setConfirmBroadcast] = useState(false)
  const [sending, setSending] = useState(false)
  const [campaigns, setCampaigns] = useState([])
  const canBroadcast = userRole === 'owner' || staffPermissions.bot === true

  async function loadAnalytics() {
    setLoading(true)
    const tables = ['profiles', 'communities', 'messages', 'nexora_memberships']
    const results = await Promise.all(tables.map(table => supabase.from(table).select('*', { count: 'exact', head: true })))
    const next = {}
    results.forEach((result, index) => { next[tables[index]] = result.error ? null : result.count || 0 })
    setCounts(next)
    const since = new Date(Date.now() - 6 * 86400000).toISOString()
    const [registrations, communityRows] = await Promise.all([
      supabase.from('profiles').select('created_at').gte('created_at', since).order('created_at', { ascending: true }).limit(2000),
      supabase.from('communities').select('created_at').gte('created_at', since).order('created_at', { ascending: true }).limit(2000)
    ])
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - (6 - index))
      const key = date.toISOString().slice(0, 10)
      return { key, label: date.toLocaleDateString(undefined, { weekday: 'short' }), members: 0, communities: 0 }
    })
    if (!registrations.error) (registrations.data || []).forEach(row => {
      const day = days.find(item => item.key === new Date(row.created_at).toISOString().slice(0, 10))
      if (day) day.members += 1
    })
    if (!communityRows.error) (communityRows.data || []).forEach(row => {
      const day = days.find(item => item.key === new Date(row.created_at).toISOString().slice(0, 10))
      if (day) day.communities += 1
    })
    setDaily(days)
    setLoading(false)
  }

  async function loadMembers() {
    setMembersLoading(true)
    const [profilesResult, rolesResult] = await Promise.all([
      supabase.from('profiles').select('id,display_name,avatar_url,created_at').order('created_at', { ascending: false }).limit(250),
      supabase.from('nexora_user_roles').select('user_id,role')
    ])
    if (profilesResult.error) onNotice('Could not load member directory: ' + profilesResult.error.message)
    else {
      const roleMap = new Map((rolesResult.data || []).map(row => [row.user_id, row.role]))
      setMembers((profilesResult.data || []).map(row => ({ ...row, role: roleMap.get(row.id) || 'member' })))
    }
    if (rolesResult.error) onNotice('Member roles could not be loaded: ' + rolesResult.error.message)
    setMembersLoading(false)
  }

  async function loadCampaigns() {
    if (!canBroadcast) return
    const { data, error } = await supabase.from('nexora_bot_campaigns')
      .select('id,audience_type,title,content,recipient_count,created_at')
      .order('created_at', { ascending: false }).limit(12)
    if (error) onNotice('Could not load announcement history: ' + error.message)
    else setCampaigns(data || [])
  }

  useEffect(() => { loadAnalytics() }, [supabase])
  useEffect(() => { if (tab === 'members') loadMembers() }, [tab, supabase])
  useEffect(() => { if (tab === 'announcements') loadCampaigns() }, [tab, canBroadcast, supabase])

  const filteredMembers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase()
    if (!query) return members
    return members.filter(member => (member.display_name || '').toLowerCase().includes(query) || member.id.toLowerCase().includes(query))
  }, [members, memberSearch])

  async function sendAnnouncement() {
    if (!canBroadcast || !content.trim() || sending) return
    setSending(true)
    const { data, error } = await supabase.rpc('nexora_bot_send_message', {
      _target_user_id: null,
      _title: title.trim() || null,
      _content: content.trim()
    })
    setSending(false)
    setConfirmBroadcast(false)
    if (error) { onNotice('Announcement could not be sent: ' + error.message); return }
    const result = Array.isArray(data) ? data[0] : data
    onNotice('Nexora Bot delivered the announcement to ' + Number(result?.recipient_count || 0).toLocaleString() + ' members.')
    setTitle('')
    setContent('')
    await loadCampaigns()
  }

  const maxActivity = Math.max(1, ...daily.map(day => day.members + day.communities))
  return <section className="nexora-ops">
    <header className="nexora-ops-heading"><div><span>PLATFORM OPERATIONS</span><h2>Admin Control Center 2.0</h2><p>Analytics, member lookup and official Nexora announcements.</p></div><button type="button" onClick={() => { loadAnalytics(); if (tab === 'members') loadMembers(); if (tab === 'announcements') loadCampaigns() }} disabled={loading}><RefreshCw size={15}/> Refresh</button></header>
    <nav className="nexora-ops-tabs">
      <button type="button" className={tab === 'analytics' ? 'active' : ''} onClick={() => setTab('analytics')}><TrendingUp size={15}/> Analytics</button>
      <button type="button" className={tab === 'members' ? 'active' : ''} onClick={() => setTab('members')}><Users size={15}/> Member directory</button>
      {canBroadcast && <button type="button" className={tab === 'announcements' ? 'active' : ''} onClick={() => setTab('announcements')}><Megaphone size={15}/> Announcements</button>}
    </nav>

    {tab === 'analytics' && <>
      <div className="nexora-ops-stat-grid">{METRICS.map(metric => <StatCard key={metric.key} metric={metric} value={counts[metric.key]} loading={loading}/>)}</div>
      <section className="nexora-ops-panel"><div className="nexora-ops-panel-heading"><div><h3><Activity size={17}/> Growth over the last 7 days</h3><p>New accounts and communities created each day.</p></div><span>7 DAYS</span></div>
        <div className="nexora-ops-chart">{daily.map(day => <div className="nexora-ops-chart-day" key={day.key}><div className="nexora-ops-chart-bars"><i title={day.members + ' new members'} style={{ height: Math.max(3, day.members / maxActivity * 100) + '%' }}/><b title={day.communities + ' new communities'} style={{ height: Math.max(3, day.communities / maxActivity * 100) + '%' }}/></div><small>{day.label}</small><strong>{day.members + day.communities}</strong></div>)}</div>
        <div className="nexora-ops-chart-legend"><span><i/> New members</span><span><i/> New communities</span></div>
      </section>
      <p className="nexora-ops-footnote">Counts come directly from Supabase. Premium membership totals represent rows in the membership table, not verified Stripe revenue.</p>
    </>}

    {tab === 'members' && <section className="nexora-ops-panel">
      <div className="nexora-ops-panel-heading"><div><h3><Users size={17}/> Member directory</h3><p>Search the latest 250 registered profiles. Use existing tools for role and moderation actions.</p></div><button type="button" onClick={loadMembers} disabled={membersLoading}><RefreshCw size={14}/></button></div>
      <label className="nexora-ops-search"><Search size={16}/><input value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Search display name or user ID…"/></label>
      {membersLoading ? <div className="nexora-ops-empty">Loading members…</div> : <div className="nexora-ops-member-list">{filteredMembers.map(member => <article key={member.id}><div className="nexora-ops-avatar">{member.avatar_url ? <img src={member.avatar_url} alt=""/> : (member.display_name || 'N').slice(0,1).toUpperCase()}</div><div className="nexora-ops-member-info"><strong>{member.display_name || 'Nexora member'}</strong><small>{member.id.slice(0,8)} · Joined {member.created_at ? new Date(member.created_at).toLocaleDateString() : 'date unavailable'}</small></div><span className={'nexora-ops-role role-' + member.role}>{member.role}</span></article>)}</div>}
      {!membersLoading && !filteredMembers.length && <div className="nexora-ops-empty">No members match that search.</div>}
      <div className="nexora-ops-actions"><button type="button" onClick={() => onOpenTab('members')}>Open full member management <ArrowRight size={15}/></button><button type="button" onClick={() => onOpenTab('moderation')}>Open moderation <ShieldCheck size={15}/></button></div>
    </section>}

    {tab === 'announcements' && canBroadcast && <div className="nexora-ops-announcement-layout">
      <section className="nexora-ops-panel"><div className="nexora-ops-panel-heading"><div><h3><Megaphone size={17}/> Global announcement</h3><p>Send an official Nexora Bot message to every member.</p></div></div>
        {!canBroadcast ? <div className="nexora-ops-empty">Only Owners and Admins can send platform-wide announcements.</div> : <>
          <label className="nexora-ops-field">Title (optional)<input value={title} onChange={event => setTitle(event.target.value)} maxLength={120} placeholder="What's new in Nexora?"/></label>
          <label className="nexora-ops-field">Announcement<textarea value={content} onChange={event => setContent(event.target.value)} maxLength={5000} rows={7} placeholder="Write an update for all Nexora members…"/></label>
          {!confirmBroadcast ? <button className="nexora-ops-send" type="button" disabled={!content.trim() || sending} onClick={() => setConfirmBroadcast(true)}><Send size={15}/> Review global announcement</button> : <div className="nexora-ops-confirm"><strong>Send this announcement to every Nexora member?</strong><p>This uses the existing Nexora Bot broadcast system.</p><button type="button" onClick={() => setConfirmBroadcast(false)}>Cancel</button><button type="button" disabled={sending} onClick={sendAnnouncement}>{sending ? 'Sending…' : 'Confirm and send'}</button></div>}
        </>}
      </section>
      <section className="nexora-ops-panel"><div className="nexora-ops-panel-heading"><div><h3><Activity size={17}/> Recent announcements</h3><p>Latest broadcast campaigns.</p></div><button type="button" onClick={loadCampaigns}><RefreshCw size={14}/></button></div>
        <div className="nexora-ops-campaigns">{campaigns.map(item => <article key={item.id}><strong>{item.title || 'Nexora announcement'}</strong><p>{item.content}</p><small>{Number(item.recipient_count || 0).toLocaleString()} recipients · {new Date(item.created_at).toLocaleString()}</small></article>)}{!campaigns.length && <div className="nexora-ops-empty">No announcements have been sent yet.</div>}</div>
      </section>
    </div>}
  </section>
}
