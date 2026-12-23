import { useMemo, useState } from 'react'
import { Activity, AlertTriangle, Clock3, Download, RefreshCw, ShieldAlert, ShieldCheck, Users } from 'lucide-react'
import './NexoraAdminSecurityCenter.css'

const HIGH_RISK = /(ban|warning|revoke|delete|permission|role|feature|billing|campaign|admin|staff|security|report|moderation)/i
const CRITICAL = /(ban|revoke|delete|permission|role|admin|staff)/i

function csvCell(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"'
}

function exportEvents(rows, memberById) {
  const header = ['Timestamp', 'Risk', 'Action', 'Actor', 'Target', 'Reason']
  const lines = [header.map(csvCell).join(',')]
  for (const row of rows) {
    const actor = memberById.get(row.actor_id)?.display_name || 'System'
    const target = memberById.get(row.target_user_id)?.display_name || ''
    const action = String(row.action || 'platform_event')
    const risk = CRITICAL.test(action) ? 'High' : HIGH_RISK.test(action) ? 'Elevated' : 'Normal'
    lines.push([row.created_at, risk, action, actor, target, row.reason || ''].map(csvCell).join(','))
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'nexora-security-activity.csv'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function NexoraAdminSecurityCenter({ entries = [], members = [], loading = false, onRefresh = () => {}, live = false }) {
  const [period, setPeriod] = useState('7d')
  const [query, setQuery] = useState('')
  const memberById = useMemo(() => new Map(members.map(member => [member.id, member])), [members])
  const enriched = useMemo(() => entries.map(entry => {
    const action = String(entry.action || 'platform_event')
    const risk = CRITICAL.test(action) ? 'high' : HIGH_RISK.test(action) ? 'elevated' : 'normal'
    return { ...entry, action, risk, actorName: memberById.get(entry.actor_id)?.display_name || 'System', targetName: memberById.get(entry.target_user_id)?.display_name || '' }
  }), [entries, memberById])
  const cutoff = period === '24h' ? Date.now() - 86400000 : period === '7d' ? Date.now() - 7 * 86400000 : period === '30d' ? Date.now() - 30 * 86400000 : 0
  const filtered = enriched.filter(entry => {
    const date = entry.created_at ? new Date(entry.created_at).getTime() : 0
    const matchesPeriod = !cutoff || date >= cutoff
    const haystack = [entry.action, entry.reason, entry.actorName, entry.targetName].join(' ').toLowerCase()
    return matchesPeriod && (!query.trim() || haystack.includes(query.trim().toLowerCase()))
  })
  const elevated = filtered.filter(entry => entry.risk !== 'normal')
  const critical = filtered.filter(entry => entry.risk === 'high')
  const activeActors = new Set(filtered.map(entry => entry.actor_id).filter(Boolean)).size
  const actorBursts = useMemo(() => {
    const byActor = new Map()
    for (const entry of enriched) {
      if (!entry.actor_id || !entry.created_at) continue
      const time = new Date(entry.created_at).getTime()
      if (!Number.isFinite(time)) continue
      const list = byActor.get(entry.actor_id) || []
      list.push({ time, entry })
      byActor.set(entry.actor_id, list)
    }
    const alerts = []
    for (const [actorId, events] of byActor) {
      events.sort((a, b) => a.time - b.time)
      for (let i = 0; i < events.length; i++) {
        const windowEvents = events.slice(i).filter(item => item.time - events[i].time <= 10 * 60 * 1000)
        const sensitive = windowEvents.filter(item => HIGH_RISK.test(item.entry.action))
        if (sensitive.length >= 4) {
          alerts.push({ actorId, actorName: windowEvents[0].entry.actorName, count: sensitive.length, firstAt: events[i].time, lastAt: sensitive[sensitive.length - 1].time })
          break
        }
      }
    }
    return alerts.sort((a, b) => b.count - a.count)
  }, [enriched])
  const eventTypes = useMemo(() => {
    const counts = new Map()
    for (const entry of filtered) counts.set(entry.action, (counts.get(entry.action) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [filtered])

  return <section className="nexora-security-page">
    <div className="nexora-security-heading">
      <div><span>TRUST &amp; SAFETY</span><h2>Security &amp; Activity Center</h2><p>Review sensitive platform actions and unusual activity recorded in Nexora's global audit log.</p></div>
      <div className="nexora-security-actions"><span className={live ? 'nexora-security-live' : ''}><i/>{live ? 'LIVE FEED' : 'AUDIT SNAPSHOT'}</span><button type="button" onClick={onRefresh} disabled={loading}><RefreshCw size={14}/>{loading ? 'Refreshing…' : 'Refresh'}</button><button type="button" onClick={() => exportEvents(filtered, memberById)} disabled={!filtered.length}><Download size={14}/>Export</button></div>
    </div>
    <div className="nexora-security-metrics">
      <article><span><Activity size={16}/> Recorded events</span><strong>{filtered.length.toLocaleString()}</strong><small>Within selected period</small></article>
      <article><span><AlertTriangle size={16}/> Elevated actions</span><strong>{elevated.length.toLocaleString()}</strong><small>Matched sensitive action patterns</small></article>
      <article><span><ShieldAlert size={16}/> High-risk actions</span><strong>{critical.length.toLocaleString()}</strong><small>Review recommended</small></article>
      <article><span><Users size={16}/> Staff actors</span><strong>{activeActors.toLocaleString()}</strong><small>Unique actors in this view</small></article>
    </div>
    <div className="nexora-security-grid">
      <section className="nexora-security-panel">
        <div className="nexora-security-panel-head"><div><ShieldAlert size={17}/><strong>Activity signals</strong></div><small>Heuristic review · not an automated verdict</small></div>
        {actorBursts.length ? actorBursts.map((alert, index) => <article className="nexora-security-alert" key={alert.actorId}><span><AlertTriangle size={16}/></span><div><strong>Unusually frequent sensitive actions</strong><p>{alert.actorName} recorded {alert.count}+ sensitive actions within a 10-minute window.</p><small>{new Date(alert.firstAt).toLocaleString()} – {new Date(alert.lastAt).toLocaleTimeString()}</small></div></article>) : <div className="nexora-security-empty"><ShieldCheck size={22}/><strong>No activity bursts detected</strong><span>Based on the currently loaded audit events.</span></div>}
        <div className="nexora-security-event-types"><strong>Most common event types</strong>{eventTypes.length ? eventTypes.map(([action, count]) => <div key={action}><span>{action.replaceAll('_', ' ')}</span><b>{count}</b></div>) : <small>No event types in this period.</small>}</div>
      </section>
      <section className="nexora-security-panel">
        <div className="nexora-security-panel-head"><div><Clock3 size={17}/><strong>Recent security activity</strong></div><select aria-label="Activity period" value={period} onChange={event => setPeriod(event.target.value)}><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All loaded</option></select></div>
        <input className="nexora-security-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search action, actor, target or reason…"/>
        <div className="nexora-security-feed">{loading ? <div className="nexora-security-empty">Loading security activity…</div> : filtered.length ? filtered.slice(0, 40).map(entry => <article className="nexora-security-feed-row" key={entry.id}><span className={'nexora-security-risk ' + entry.risk}>{entry.risk === 'high' ? <ShieldAlert size={15}/> : entry.risk === 'elevated' ? <AlertTriangle size={15}/> : <Activity size={15}/>}</span><div><strong>{entry.action.replaceAll('_', ' ')}</strong><p>{entry.reason || 'No reason attached to this event.'}</p><small>{entry.actorName}{entry.targetName ? ' → ' + entry.targetName : ''} · {entry.created_at ? new Date(entry.created_at).toLocaleString() : 'Time unavailable'}</small></div></article>) : <div className="nexora-security-empty">No activity matches this view.</div>}</div>
      </section>
    </div>
    <div className="nexora-security-limits"><ShieldCheck size={15}/><span>Data scope: the latest 100 global audit events currently available to your staff account. Nexora does not yet record authentication failures or login-session telemetry in this feed, so this page does not claim to detect failed logins or compromised accounts.</span></div>
  </section>
}
