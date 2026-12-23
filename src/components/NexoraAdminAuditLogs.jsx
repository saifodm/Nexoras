import { useMemo, useState } from 'react'
import { Activity, ClipboardList, Download, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import './NexoraAdminAuditLogs.css'

function csvCell(value) {
  const text = String(value ?? '')
  return '"' + text.replaceAll('"', '""') + '"'
}

function downloadCsv(rows) {
  const header = ['Timestamp', 'Action', 'Reason', 'Actor', 'Target']
  const lines = [
    header.map(csvCell).join(','),
    ...rows.map(row => [
      row.created_at ? new Date(row.created_at).toISOString() : '',
      String(row.action || 'Platform event').replaceAll('_', ' '),
      row.reason || '',
      row.actorName || 'System',
      row.targetName || ''
    ].map(csvCell).join(','))
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'nexora-audit-logs.csv'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function NexoraAdminAuditLogs({ entries = [], members = [], loading = false, onRefresh = () => {}, userRole = 'member' }) {
  const [query, setQuery] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [period, setPeriod] = useState('all')

  const memberById = useMemo(() => new Map(members.map(member => [member.id, member])), [members])
  const actions = useMemo(() => [...new Set(entries.map(entry => entry.action || 'platform_event'))].sort(), [entries])
  const normalizedEntries = useMemo(() => entries.map(entry => ({
    ...entry,
    actorName: memberById.get(entry.actor_id)?.display_name || 'System',
    targetName: memberById.get(entry.target_user_id)?.display_name || ''
  })), [entries, memberById])

  const filteredEntries = useMemo(() => {
    const term = query.trim().toLowerCase()
    const cutoff = period === '24h' ? Date.now() - 86400000
      : period === '7d' ? Date.now() - 7 * 86400000
      : period === '30d' ? Date.now() - 30 * 86400000 : 0
    return normalizedEntries.filter(entry => {
      const action = entry.action || 'platform_event'
      const matchesAction = actionFilter === 'all' || action === actionFilter
      const matchesPeriod = !cutoff || (entry.created_at && new Date(entry.created_at).getTime() >= cutoff)
      const haystack = [action, entry.reason, entry.actorName, entry.targetName, entry.actor_id, entry.target_user_id]
        .filter(Boolean).join(' ').toLowerCase()
      return matchesAction && matchesPeriod && (!term || haystack.includes(term))
    })
  }, [normalizedEntries, query, actionFilter, period])

  if (!['owner', 'admin', 'moderator'].includes(userRole)) {
    return <section className="nexora-admin-audit-page"><div className="nexora-admin-access-card"><ShieldCheck size={24}/><strong>Staff access required</strong><p>Global audit logs are available to platform staff.</p></div></section>
  }

  return <section className="nexora-admin-audit-page nexora-admin-audit-enhanced">
    <div className="nexora-admin-section-heading">
      <div><span>TRANSPARENCY</span><h2>Global Audit Logs</h2><p>Search and review platform-wide moderation events.</p></div>
      <div className="nexora-audit-header-actions">
        <button className="nexora-admin-refresh" type="button" onClick={onRefresh} disabled={loading}><RefreshCw size={15}/>{loading ? 'Refreshing…' : 'Refresh'}</button>
        <button className="nexora-audit-export" type="button" onClick={() => downloadCsv(filteredEntries)} disabled={!filteredEntries.length}><Download size={15}/>Export CSV</button>
      </div>
    </div>
    <div className="nexora-audit-summary">
      <article><span><Activity size={16}/> Loaded events</span><strong>{entries.length.toLocaleString()}</strong></article>
      <article><span><Search size={16}/> Matching events</span><strong>{filteredEntries.length.toLocaleString()}</strong></article>
      <article><span><ClipboardList size={16}/> Event types</span><strong>{actions.length.toLocaleString()}</strong></article>
    </div>
    <div className="nexora-audit-toolbar">
      <label className="nexora-audit-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search action, reason, actor or target…"/></label>
      <select aria-label="Filter by action" value={actionFilter} onChange={event => setActionFilter(event.target.value)}>
        <option value="all">All actions</option>
        {actions.map(action => <option value={action} key={action}>{String(action).replaceAll('_', ' ')}</option>)}
      </select>
      <select aria-label="Filter by time period" value={period} onChange={event => setPeriod(event.target.value)}>
        <option value="all">Any time</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option>
      </select>
    </div>
    <div className="nexora-admin-audit-card">
      {loading ? <div className="nexora-admin-mod-empty">Loading audit events…</div>
        : filteredEntries.length === 0 ? <div className="nexora-admin-mod-empty">{entries.length ? 'No events match these filters.' : 'No global audit events yet.'}</div>
        : <div className="nexora-admin-audit-list">
          {filteredEntries.map(entry => <article className="nexora-admin-audit-row" key={entry.id}>
            <div className="nexora-admin-audit-icon"><ClipboardList size={16}/></div>
            <div className="nexora-admin-audit-content">
              <strong>{String(entry.action || 'Platform event').replaceAll('_', ' ')}</strong>
              <p>{entry.reason || 'No reason provided'}</p>
              <small>{entry.actorName}{entry.targetName ? ` → ${entry.targetName}` : ''} · {entry.created_at ? new Date(entry.created_at).toLocaleString() : 'Date unavailable'}</small>
            </div>
          </article>)}
        </div>}
    </div>
    <p className="nexora-audit-footnote">Export includes only the events currently loaded and visible after filtering. Access remains restricted to Owner, Admin and Moderator roles.</p>
  </section>
}
