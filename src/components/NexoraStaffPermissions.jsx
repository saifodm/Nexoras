import { useEffect, useMemo, useState } from 'react'
import { ShieldCheck, RefreshCw, Save, Lock, Check, X } from 'lucide-react'
import './NexoraStaffPermissions.css'

const PERMISSIONS = [
  { key: 'control', title: 'Control Center', description: 'View platform-wide service counts and operational snapshots.' },
  { key: 'operations', title: 'Platform Operations', description: 'View growth analytics and the member directory.' },
  { key: 'support', title: 'Support Inbox', description: 'Read and respond to member support requests.' },
  { key: 'features', title: 'Feature Controls', description: 'Enable or disable platform feature flags.' },
  { key: 'overview', title: 'Dashboard Overview', description: 'View platform activity, staff presence and summary metrics.' },
  { key: 'communities', title: 'Communities', description: 'Inspect communities, channels, memberships and community history.' },
  { key: 'members', title: 'Members', description: 'Browse member accounts and staff role assignments.' },
  { key: 'badges', title: 'Badges & XP', description: 'Award or revoke official profile badges.' },
  { key: 'moderation', title: 'Moderation Review', description: 'Review member reports and inspect global warnings and bans.' },
  { key: 'manage_moderation', title: 'Issue / Revoke Global Moderation', description: 'Issue or revoke platform-wide warnings and bans.' },
  { key: 'audit', title: 'Audit Logs', description: 'Read global platform audit events.' },
  { key: 'bot', title: 'Nexora Bot', description: 'View campaign history and send official Bot announcements.' }
]

const DEFAULTS = {
  admin: Object.fromEntries(PERMISSIONS.map(item => [item.key, true])),
  moderator: Object.fromEntries(PERMISSIONS.map(item => [item.key, ['control','operations','support','overview','communities','members','moderation','audit'].includes(item.key)]))
}

function normalizeMatrix(value) {
  return Object.fromEntries(['admin', 'moderator'].map(role => [
    role,
    Object.fromEntries(PERMISSIONS.map(item => [item.key, value?.[role]?.[item.key] === true]))
  ]))
}

export default function NexoraStaffPermissions({ supabase, onNotice = () => {} }) {
  const [matrix, setMatrix] = useState(DEFAULTS)
  const [drafts, setDrafts] = useState(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [savingRole, setSavingRole] = useState('')
  const [loadError, setLoadError] = useState('')

  async function load() {
    setLoading(true)
    setLoadError('')
    const { data, error } = await supabase.rpc('nexora_admin_get_staff_permission_matrix')
    if (error) {
      setLoadError(error.message)
      onNotice('Could not load staff permissions: ' + error.message)
    } else {
      const next = normalizeMatrix(data || {})
      setMatrix(next)
      setDrafts(next)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [supabase])

  const changed = useMemo(() => Object.fromEntries(['admin', 'moderator'].map(role => [
    role, PERMISSIONS.some(item => matrix[role]?.[item.key] !== drafts[role]?.[item.key])
  ])), [matrix, drafts])

  function toggle(role, key, enabled) {
    setDrafts(current => ({ ...current, [role]: { ...current[role], [key]: enabled } }))
  }

  async function save(role) {
    if (savingRole || !changed[role]) return
    setSavingRole(role)
    const { data, error } = await supabase.rpc('nexora_admin_update_staff_permissions', {
      _role: role,
      _permissions: drafts[role]
    })
    setSavingRole('')
    if (error) {
      onNotice('Could not save ' + role + ' permissions: ' + error.message)
      return
    }
    const next = normalizeMatrix({ [role]: data, [role === 'admin' ? 'moderator' : 'admin']: matrix[role === 'admin' ? 'moderator' : 'admin'] })
    setMatrix(next)
    setDrafts(next)
    onNotice(role === 'admin' ? 'Admin permissions saved.' : 'Moderator permissions saved.')
  }

  return <section className="nexora-staff-permissions">
    <header className="nexora-staff-permissions-heading">
      <div><span>OWNER ACCESS CONTROL</span><h2>Platform Staff Permissions</h2><p>Choose which parts of the Nexora Admin Dashboard each staff role can access. The Owner always keeps full access.</p></div>
      <button type="button" onClick={load} disabled={loading || Boolean(savingRole)}><RefreshCw size={15}/> Refresh</button>
    </header>
    <div className="nexora-staff-permissions-owner-note"><Lock size={17}/><span><strong>Owner protection is permanent</strong><small>Only the Owner can edit this matrix. Admins and Moderators cannot grant themselves access or change staff permissions.</small></span><Check size={17}/></div>
    {loadError && <div className="nexora-staff-permissions-error">Permissions could not be loaded. Existing settings have not been changed.</div>}
    {loading ? <div className="nexora-staff-permissions-empty">Loading platform permissions…</div> : <div className="nexora-staff-permissions-grid">
      {['admin', 'moderator'].map(role => <article className={'nexora-staff-permission-card role-' + role} key={role}>
        <div className="nexora-staff-permission-card-heading"><div><span><ShieldCheck size={18}/></span><div><h3>{role === 'admin' ? 'Admin' : 'Moderator'}</h3><p>{role === 'admin' ? 'Platform management staff' : 'Community safety staff'}</p></div></div><b>{PERMISSIONS.filter(item => drafts[role]?.[item.key]).length}/{PERMISSIONS.length} enabled</b></div>
        <div className="nexora-staff-permission-list">
          {PERMISSIONS.map(item => <label className="nexora-staff-permission-row" key={item.key}>
            <span><strong>{item.title}</strong><small>{item.description}</small></span>
            <input type="checkbox" checked={drafts[role]?.[item.key] === true} disabled={Boolean(loadError) || Boolean(savingRole)} onChange={event => toggle(role, item.key, event.target.checked)} aria-label={role + ': ' + item.title}/>
          </label>)}
        </div>
        <footer><span>{changed[role] ? 'Unsaved changes' : 'All changes saved'}</span><button type="button" onClick={() => save(role)} disabled={!changed[role] || Boolean(savingRole)}>{savingRole === role ? 'Saving…' : <><Save size={15}/> Save {role} permissions</>}</button></footer>
      </article>)}
    </div>}
    <p className="nexora-staff-permissions-footnote"><Check size={14}/> Sensitive table access and database functions also enforce permissions. The separately deployed global moderation Edge Function must receive the matching manage_moderation check to block direct function calls too.</p>
  </section>
}
