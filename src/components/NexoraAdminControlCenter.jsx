import { useCallback, useEffect, useState } from 'react'
import {
  Activity, Users, Server, MessageSquare, Crown, Bot, ShieldCheck,
  Database, RefreshCw, AlertTriangle, Sparkles, Radio, HardDrive,
  CheckCircle2, CircleHelp, TrendingUp, Clock3
} from 'lucide-react'

const METRICS = [
  { key: 'profiles', label: 'Registered accounts', table: 'profiles', icon: Users, group: 'platform' },
  { key: 'communities', label: 'Communities', table: 'communities', icon: Server, group: 'platform' },
  { key: 'community_members', label: 'Community memberships', table: 'community_members', icon: Users, group: 'platform' },
  { key: 'channels', label: 'Channels', table: 'channels', icon: MessageSquare, group: 'platform' },
  { key: 'messages', label: 'Messages', table: 'messages', icon: MessageSquare, group: 'platform' },
  { key: 'memberships', label: 'Premium memberships', table: 'nexora_memberships', icon: Crown, group: 'premium' },
  { key: 'community_bots', label: 'Installed bots', table: 'community_bots', icon: Bot, group: 'bots' },
  { key: 'elevate_boosts', label: 'Active Elevate boosts', table: 'nexora_elevate_active_boosts', icon: Sparkles, group: 'premium' },
  { key: 'reports', label: 'User reports', table: 'nexora_global_reports', icon: AlertTriangle, group: 'safety' },
  { key: 'warnings', label: 'Global warnings', table: 'nexora_global_warnings', icon: ShieldCheck, group: 'safety' },
  { key: 'bans', label: 'Global bans', table: 'nexora_global_bans', icon: ShieldCheck, group: 'safety' },
  { key: 'audit', label: 'Audit events', table: 'nexora_global_audit_logs', icon: Activity, group: 'safety' },
  { key: 'bot_catalog', label: 'Available bot types', table: 'nexora_bot_catalog', icon: Bot, group: 'bots' }
]

const GROUPS = [
  { key: 'platform', title: 'Platform activity', description: 'Live totals from Nexora core tables.' },
  { key: 'premium', title: 'Premium ecosystem', description: 'Memberships and Nexora Elevate.' },
  { key: 'bots', title: 'Bots & integrations', description: 'Installed bots and the available bot catalog.' },
  { key: 'safety', title: 'Safety & security', description: 'Reports, global moderation and audit history.' }
]

function formatCount(value) {
  return typeof value === 'number' ? value.toLocaleString() : '—'
}

function MetricCard({ metric, value, state }) {
  const Icon = metric.icon
  return <article className={`nexora-control-metric ${state === 'unavailable' ? 'is-unavailable' : ''}`}>
    <div className="nexora-control-metric-icon"><Icon size={18}/></div>
    <div className="nexora-control-metric-value">{state === 'loading' ? '…' : state === 'unavailable' ? 'N/A' : formatCount(value)}</div>
    <div className="nexora-control-metric-label">{metric.label}</div>
    <small>{state === 'unavailable' ? 'Not available to this session' : state === 'loading' ? 'Checking database' : 'Database count'}</small>
  </article>
}

export default function NexoraAdminControlCenter({ supabase, allMembers = [], onlineCount = 0, adminRoles = [], adminAnalytics = { communities: [], auditLogs: [] } }) {
  const [counts, setCounts] = useState({})
  const [states, setStates] = useState({})
  const [recentEvents, setRecentEvents] = useState([])
  const [eventsState, setEventsState] = useState('loading')
  const [refreshedAt, setRefreshedAt] = useState(null)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    if (!supabase || loading) return
    setLoading(true)
    setStates(Object.fromEntries(METRICS.map(metric => [metric.key, 'loading'])))
    const results = await Promise.all(METRICS.map(async metric => {
      try {
        const { count, error } = await supabase.from(metric.table).select('*', { count: 'exact', head: true })
        if (error) return { key: metric.key, state: 'unavailable', count: null }
        return { key: metric.key, state: 'ready', count: count ?? 0 }
      } catch {
        return { key: metric.key, state: 'unavailable', count: null }
      }
    }))
    const nextCounts = {}
    const nextStates = {}
    results.forEach(result => {
      nextCounts[result.key] = result.count
      nextStates[result.key] = result.state
    })
    setCounts(nextCounts)
    setStates(nextStates)
    setEventsState('loading')
    try {
      const { data, error } = await supabase.from('nexora_global_audit_logs')
        .select('id, actor_id, target_user_id, action, reason, created_at')
        .order('created_at', { ascending: false }).limit(8)
      if (error) throw error
      setRecentEvents(data || [])
      setEventsState('ready')
    } catch {
      setRecentEvents([])
      setEventsState('unavailable')
    }
    setRefreshedAt(new Date())
    setLoading(false)
  }, [supabase, loading])

  useEffect(() => {
    refresh()
  }, [supabase])

  const staffCount = adminRoles.filter(item => ['owner', 'admin', 'moderator'].includes(item.role)).length
  const activeMembershipCount = (counts.memberships ?? 0)
  const groups = GROUPS.map(group => ({ ...group, metrics: METRICS.filter(metric => metric.group === group.key) }))

  return <section className="nexora-control-center">
    <div className="nexora-control-heading">
      <div>
        <span className="nexora-control-eyebrow">NEXORA PLATFORM OPERATIONS</span>
        <h2>Platform Control Center</h2>
        <p>A consolidated view of the services, communities and systems powering Nexora.</p>
      </div>
      <button type="button" className="nexora-control-refresh" onClick={refresh} disabled={loading}>
        <RefreshCw size={15} className={loading ? 'nexora-control-spin' : ''}/>{loading ? 'Refreshing…' : 'Refresh data'}
      </button>
    </div>

    <div className="nexora-control-live-strip">
      <span><i/> DATABASE SNAPSHOT</span>
      <small>{refreshedAt ? `Updated ${refreshedAt.toLocaleTimeString()}` : 'Waiting for first refresh'}</small>
    </div>

    <div className="nexora-control-quick-grid">
      <article><span><Users size={16}/> Accounts</span><strong>{allMembers.length.toLocaleString()}</strong><small>Profiles loaded in this session</small></article>
      <article><span><Radio size={16}/> Online now</span><strong>{onlineCount.toLocaleString()}</strong><small>Current presence count</small></article>
      <article><span><ShieldCheck size={16}/> Platform staff</span><strong>{staffCount.toLocaleString()}</strong><small>Roles loaded by admin tools</small></article>
      <article><span><Crown size={16}/> Membership records</span><strong>{formatCount(activeMembershipCount)}</strong><small>{states.memberships === 'unavailable' ? 'Membership table unavailable' : 'All accessible membership records'}</small></article>
    </div>

    {groups.map(group => <section className="nexora-control-group" key={group.key}>
      <div className="nexora-control-group-heading"><div><h3>{group.title}</h3><p>{group.description}</p></div><span>{group.metrics.filter(metric => states[metric.key] === 'ready').length}/{group.metrics.length} sources connected</span></div>
      <div className="nexora-control-metric-grid">
        {group.metrics.map(metric => <MetricCard key={metric.key} metric={metric} value={counts[metric.key]} state={states[metric.key] || 'loading'}/>)}
      </div>
    </section>)}

    <div className="nexora-control-two-col">
      <section className="nexora-control-panel">
        <div className="nexora-control-panel-title"><Activity size={18}/><div><h3>Recent platform audit</h3><p>Latest global administrative and moderation events.</p></div></div>
        {eventsState === 'loading' ? <div className="nexora-control-empty">Loading audit history…</div> : eventsState === 'unavailable' ? <div className="nexora-control-empty"><CircleHelp size={18}/> Audit history is unavailable to this session.</div> : recentEvents.length ? <div className="nexora-control-event-list">
          {recentEvents.map(event => <article key={event.id}><span className="nexora-control-event-icon"><Clock3 size={15}/></span><div><strong>{String(event.action || 'Platform event').replaceAll('_', ' ')}</strong><small>{event.reason || 'No additional details'}</small><time>{event.created_at ? new Date(event.created_at).toLocaleString() : '—'}</time></div></article>)}
        </div> : <div className="nexora-control-empty">No global audit events have been recorded yet.</div>}
      </section>
      <section className="nexora-control-panel">
        <div className="nexora-control-panel-title"><Database size={18}/><div><h3>Service observability</h3><p>Honest status of platform integrations.</p></div></div>
        <div className="nexora-control-service"><span className="nexora-control-service-icon"><Database size={16}/></span><div><strong>Supabase data access</strong><small>Based on successful database count queries</small></div><b className={Object.values(states).some(value => value === 'ready') ? 'connected' : 'unknown'}>{Object.values(states).some(value => value === 'ready') ? 'RESPONDING' : 'UNKNOWN'}</b></div>
        <div className="nexora-control-service"><span className="nexora-control-service-icon"><Bot size={16}/></span><div><strong>Music worker uptime</strong><small>Requires a worker health endpoint</small></div><b className="unknown">NOT INSTRUMENTED</b></div>
        <div className="nexora-control-service"><span className="nexora-control-service-icon"><Radio size={16}/></span><div><strong>Voice session health</strong><small>Requires server-side voice telemetry</small></div><b className="unknown">NOT INSTRUMENTED</b></div>
        <div className="nexora-control-service"><span className="nexora-control-service-icon"><HardDrive size={16}/></span><div><strong>Storage consumption</strong><small>Requires privileged storage usage reporting</small></div><b className="unknown">NOT INSTRUMENTED</b></div>
        <div className="nexora-control-service"><span className="nexora-control-service-icon"><TrendingUp size={16}/></span><div><strong>Stripe revenue analytics</strong><small>Requires verified Stripe reporting data</small></div><b className="unknown">NOT CONNECTED</b></div>
      </section>
    </div>
    <div className="nexora-control-footnote"><CheckCircle2 size={15}/> Counts are queried from Nexora tables at refresh time. “N/A” means the current session cannot read that source; it does not mean the count is zero.</div>
  </section>
}
