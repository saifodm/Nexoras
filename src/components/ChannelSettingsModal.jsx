import { useEffect, useMemo, useState } from 'react'
import { X, Info, ShieldCheck, UserPlus, Puzzle, Trash2, Hash, Volume2, AudioLines, Settings } from 'lucide-react'

const PERMISSIONS = [
  { key: 'view_channel', label: 'View Channel', description: 'Allow members to see this channel.' },
  { key: 'send_messages', label: 'Send Messages', description: 'Allow members to send messages in this channel.' },
  { key: 'read_message_history', label: 'Read Message History', description: 'Allow members to view messages already sent in this channel.' },
  { key: 'connect', label: 'Connect', description: 'Allow members to join this voice channel.' },
  { key: 'speak', label: 'Speak', description: 'Allow members to speak in this voice channel.' },
  { key: 'manage_messages', label: 'Manage Messages', description: 'Allow members to moderate messages.' },
  { key: 'bypass_slowmode', label: 'Bypass Slowmode', description: 'Allow members to send messages without waiting for the slowmode timer.' },
  { key: 'manage_channels', label: 'Manage Channel', description: 'Allow members to edit channel settings.' }
]

export default function ChannelSettingsModal({ supabase, communityId, channel, category, categories = [], roles = [], members = [], onClose, onSaved, onDeleted, onNotice }) {
  const isCategory = Boolean(category)
  const [tab, setTab] = useState('overview')
  const [draft, setDraft] = useState(() => ({
    name: category?.name || channel?.name || '',
    position: Number(category?.position) || 0,
    description: channel?.description || '',
    slowmode_seconds: Number(channel?.slowmode_seconds) || 0,
    content_visibility: channel?.content_visibility || 'default',
    bitrate: Number(channel?.bitrate) || 64000,
    video_quality: channel?.video_quality || 'auto',
    user_limit: Number(channel?.user_limit) || 0,
    category_id: channel?.category_id || '',
    is_private: Boolean(channel?.is_private)
  }))
  const [targetType, setTargetType] = useState('role')
  const [targetId, setTargetId] = useState('')
  const [overwrites, setOverwrites] = useState([])
  const [permissionPreview, setPermissionPreview] = useState([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyPermission, setBusyPermission] = useState(false)
  const [syncingPermissions, setSyncingPermissions] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const targetOptions = targetType === 'role'
    ? roles.map(role => ({ id: role.id, label: role.name }))
    : members.map(member => ({ id: member.id, label: member.display_name || member.username || 'Member' }))
  const selectedTarget = targetOptions.find(item => item.id === targetId)
  const hasCategory = !isCategory && Boolean(draft.category_id)
  const isPermissionSynced = hasCategory && !loading && overwrites.length === 0
  const permissionRows = useMemo(() => PERMISSIONS.filter(item => {
    if (['voice', 'stage'].includes(channel?.type)) return ['view_channel', 'connect', 'speak', 'manage_channels'].includes(item.key)
    return ['view_channel', 'send_messages', 'read_message_history', 'manage_messages', 'manage_channels', 'bypass_slowmode'].includes(item.key)
  }), [channel?.type])

  useEffect(() => {
    if (!targetId && targetOptions.length) setTargetId(targetOptions[0].id)
  }, [targetId, targetType, roles, members])

  useEffect(() => {
    if (tab !== 'permissions' || isCategory || !channel?.id || !targetId) {
      setPermissionPreview([])
      setPreviewLoading(false)
      return
    }
    let cancelled = false
    async function loadPermissionPreview() {
      setPreviewLoading(true)
      const { data, error } = await supabase.rpc('nexora_preview_channel_permissions', {
        _channel_id: channel.id,
        _role_id: targetType === 'role' ? targetId : null,
        _member_id: targetType === 'member' ? targetId : null
      })
      if (cancelled) return
      setPreviewLoading(false)
      if (error) {
        setPermissionPreview([])
        onNotice?.('Could not preview permissions: ' + error.message)
        return
      }
      setPermissionPreview(data || [])
    }
    loadPermissionPreview()
    return () => { cancelled = true }
  }, [supabase, tab, isCategory, channel?.id, targetId, targetType])

  useEffect(() => {
    const onKeyDown = event => { if (event.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    async function loadOverwrites() {
      setLoading(true)
      let query = supabase.from('community_channel_permission_overwrites')
        .select('id, role_id, member_id, permission, effect')
        .eq('community_id', communityId)
      query = isCategory ? query.eq('category_id', category.id) : query.eq('channel_id', channel.id)
      const { data, error } = await query
      if (cancelled) return
      setLoading(false)
      if (error) { onNotice?.('Could not load permissions: ' + error.message); return }
      setOverwrites(data || [])
    }
    loadOverwrites()
    return () => { cancelled = true }
  }, [supabase, communityId, channel?.id, category?.id, isCategory])

  function permissionEffect(key) {
    const row = overwrites.find(item => item.permission === key && (targetType === 'role' ? item.role_id === targetId : item.member_id === targetId))
    return row?.effect || 'inherit'
  }

  async function saveOverview(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setSaveError('')
    try {
      const result = isCategory
        ? await supabase.rpc('nexora_manage_channel_category', {
            _community_id: communityId,
            _category_id: category.id,
            _name: draft.name.trim(),
            _position: Number(draft.position) || 0
          })
        : await supabase.rpc('nexora_update_channel_settings', {
            _community_id: communityId,
            _channel_id: channel.id,
            _name: draft.name.trim(),
            _description: draft.description.trim(),
            _slowmode_seconds: Number(draft.slowmode_seconds) || 0,
            _content_visibility: draft.content_visibility,
            _bitrate: Number(draft.bitrate) || 64000,
            _video_quality: draft.video_quality,
            _user_limit: Number(draft.user_limit) || 0
          })
      if (result.error) throw result.error

      if (!isCategory) {
        const privacyResult = await supabase.rpc('nexora_set_channel_privacy', {
          _community_id: communityId,
          _channel_id: channel.id,
          _is_private: Boolean(draft.is_private)
        })
        if (privacyResult.error) throw new Error('Settings saved, but privacy could not be updated: ' + privacyResult.error.message)
      }

      if (!isCategory && (draft.category_id || null) !== (channel.category_id || null)) {
        const moveResult = await supabase.rpc('nexora_move_channel_category', {
          _community_id: communityId,
          _channel_id: channel.id,
          _category_id: draft.category_id || null
        })
        if (moveResult.error) throw new Error('Settings saved, but the category could not be changed: ' + moveResult.error.message)
      }

      onSaved?.(isCategory
        ? { ...category, name: draft.name.trim(), position: Number(draft.position) || 0 }
        : { ...channel, ...draft, category_id: draft.category_id || null, is_private: Boolean(draft.is_private) })
      onNotice?.('Settings saved.')
    } catch (error) {
      const message = error?.message || 'Unknown error'
      setSaveError(message)
      onNotice?.('Could not save settings: ' + message)
    } finally {
      setSaving(false)
    }
  }

  async function savePermissions() {
    if (!targetId || busyPermission) return
    setBusyPermission(true)
    for (const permission of permissionRows) {
      const effect = permissionEffect(permission.key)
      const args = {
        _community_id: communityId,
        _category_id: isCategory ? category.id : null,
        _channel_id: isCategory ? null : channel.id,
        _role_id: targetType === 'role' ? targetId : null,
        _member_id: targetType === 'member' ? targetId : null,
        _permission: permission.key,
        _effect: effect === 'inherit' ? null : effect
      }
      const { error } = await supabase.rpc('nexora_set_channel_overwrite', args)
      if (error) {
        setBusyPermission(false)
        onNotice?.('Could not save permissions: ' + error.message)
        return
      }
    }
    setBusyPermission(false)
    onNotice?.('Permissions saved.')
    if (!isCategory && targetId) {
      const { data, error } = await supabase.rpc('nexora_preview_channel_permissions', {
        _channel_id: channel.id,
        _role_id: targetType === 'role' ? targetId : null,
        _member_id: targetType === 'member' ? targetId : null
      })
      if (!error) setPermissionPreview(data || [])
    }
  }

  async function syncPermissions() {
    if (isCategory || !channel?.id || !draft.category_id || syncingPermissions) return
    setSyncingPermissions(true)
    const { error } = await supabase.rpc('nexora_sync_channel_permissions', {
      _community_id: communityId,
      _channel_id: channel.id
    })
    setSyncingPermissions(false)
    if (error) {
      onNotice?.('Could not sync channel permissions: ' + error.message)
      return
    }
    setOverwrites([])
    onNotice?.('Channel permissions synced with its category.')
    if (targetId) {
      const { data, error: previewError } = await supabase.rpc('nexora_preview_channel_permissions', {
        _channel_id: channel.id,
        _role_id: targetType === 'role' ? targetId : null,
        _member_id: targetType === 'member' ? targetId : null
      })
      if (!previewError) setPermissionPreview(data || [])
    }
  }

  async function deleteTarget() {
    if (deleteBusy) return
    setDeleteBusy(true)
    const { error } = isCategory
      ? await supabase.rpc('nexora_delete_channel_category', { _community_id: communityId, _category_id: category.id })
      : await supabase.rpc('nexora_delete_community_channel', { _community_id: communityId, _channel_id: channel.id })
    setDeleteBusy(false)
    if (error) { onNotice?.('Could not delete: ' + error.message); return }
    onDeleted?.()
    onClose?.()
  }

  function updatePermission(key, effect) {
    setOverwrites(current => {
      const match = item => item.permission === key && (targetType === 'role' ? item.role_id === targetId : item.member_id === targetId)
      const rest = current.filter(item => !match(item))
      if (effect === 'inherit') return rest
      return [...rest, {
        permission: key,
        effect,
        role_id: targetType === 'role' ? targetId : null,
        member_id: targetType === 'member' ? targetId : null
      }]
    })
  }

  return <>
    {deleteConfirmOpen && <div className="nexora-delete-confirm-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !deleteBusy) setDeleteConfirmOpen(false) }}>
      <section className="nexora-delete-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="nexora-settings-delete-title">
        <div className="nexora-delete-confirm-icon"><Trash2 size={24}/></div>
        <h2 id="nexora-settings-delete-title">Delete {isCategory ? 'Category' : channel?.type === 'voice' || channel?.type === 'stage' ? 'Voice Channel' : 'Channel'}?</h2>
        <p>You are about to delete <strong>{isCategory ? category.name : '#' + channel.name}</strong>. {isCategory ? 'All text, voice, and stage channels inside it will also be permanently deleted.' : 'Its messages and channel data will be permanently deleted.'} This action cannot be undone.</p>
        <div className="nexora-delete-confirm-actions">
          <button type="button" disabled={deleteBusy} onClick={() => setDeleteConfirmOpen(false)}>Cancel</button>
          <button type="button" className="danger" disabled={deleteBusy} onClick={deleteTarget}>{deleteBusy ? 'Deleting…' : 'Delete ' + (isCategory ? 'Category' : 'Channel')}</button>
        </div>
      </section>
    </div>}
    <div className="nexora-channel-settings-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose?.() }}>
    <section className="nexora-channel-settings-modal" role="dialog" aria-modal="true" aria-label={isCategory ? 'Category settings' : 'Channel settings'}>
      <aside className="nexora-channel-settings-nav">
        <strong>{isCategory ? category.name : channel.name}</strong>
        <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><Info size={16}/> Overview</button>
        <button className={tab === 'permissions' ? 'active' : ''} onClick={() => setTab('permissions')}><ShieldCheck size={16}/> Permissions</button>
        {!isCategory && <><button className={tab === 'invites' ? 'active' : ''} onClick={() => setTab('invites')}><UserPlus size={16}/> Invites</button><button className={tab === 'integrations' ? 'active' : ''} onClick={() => setTab('integrations')}><Puzzle size={16}/> Integrations</button></>}
        <div className="nexora-channel-settings-nav-divider"/>
        <button className="danger" onClick={() => setDeleteConfirmOpen(true)}><Trash2 size={16}/> Delete {isCategory ? 'Category' : 'Channel'}</button>
      </aside>
      <main className="nexora-channel-settings-main">
        <button className="nexora-channel-settings-close" onClick={onClose} aria-label="Close settings"><X size={20}/><small>ESC</small></button>
        {tab === 'overview' ? <form onSubmit={saveOverview}>
          <h2>Overview</h2>
          <label>{isCategory ? 'Category Name' : 'Channel Name'}<input value={draft.name} maxLength={isCategory ? 80 : 40} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))}/></label>
          {isCategory && <label>Category Position<input type="number" min="0" value={draft.position} onChange={event => setDraft(current => ({ ...current, position: Number(event.target.value) }))}/><small>Lower numbers appear closer to the top.</small></label>}
          {!isCategory && <>
            <label>Description<textarea value={draft.description} rows={2} maxLength={500} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))}/></label>
            {!['voice','stage'].includes(channel.type) ? <>
              <label>Slowmode<select value={draft.slowmode_seconds} onChange={event => setDraft(current => ({ ...current, slowmode_seconds: Number(event.target.value) }))}>
                <option value="0">Off</option><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="60">1 minute</option><option value="300">5 minutes</option><option value="900">15 minutes</option><option value="3600">1 hour</option>
              </select><small>Members can send one message per interval.</small></label>
              <fieldset><legend>Content Visibility</legend>
                <label className="nexora-channel-radio"><input type="radio" name="visibility" checked={draft.content_visibility === 'default'} onChange={() => setDraft(current => ({ ...current, content_visibility: 'default' }))}/> <span>Default<small>Channel content is always visible.</small></span></label>
                <label className="nexora-channel-radio"><input type="radio" name="visibility" checked={draft.content_visibility === 'spoiler'} onChange={() => setDraft(current => ({ ...current, content_visibility: 'spoiler' }))}/> <span>Spoiler Channel<small>Mark this channel as containing spoilers; members can choose to reveal them.</small></span></label>
              </fieldset>
            </> : <>
              <label>Bitrate <small>{Math.round(Number(draft.bitrate)/1000)} kbps</small><input type="range" min="8000" max="128000" step="8000" value={draft.bitrate} onChange={event => setDraft(current => ({ ...current, bitrate: Number(event.target.value) }))}/></label>
              <fieldset><legend>Video Quality</legend><label className="nexora-channel-radio"><input type="radio" checked={draft.video_quality === 'auto'} onChange={() => setDraft(current => ({ ...current, video_quality: 'auto' }))}/> Auto</label><label className="nexora-channel-radio"><input type="radio" checked={draft.video_quality === '720p'} onChange={() => setDraft(current => ({ ...current, video_quality: '720p' }))}/> 720p</label></fieldset>
              <label>User Limit<input type="number" min="0" max="99" value={draft.user_limit} onChange={event => setDraft(current => ({ ...current, user_limit: Number(event.target.value) }))}/><small>0 means unlimited.</small></label>
            </>}
            <label className="nexora-channel-private-toggle"><input type="checkbox" checked={Boolean(draft.is_private)} onChange={event => setDraft(current => ({ ...current, is_private: event.target.checked }))}/> <span><strong>Private Channel</strong><small>Only members with an explicit View Channel permission can see this channel. Server managers can always access it.</small></span></label>
            <label>Category<select value={draft.category_id} onChange={event => setDraft(current => ({ ...current, category_id: event.target.value }))}><option value="">No category</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          </>}
          {saveError && <div className="nexora-channel-settings-error" role="alert">{saveError}</div>}
          <button className="nexora-channel-settings-save" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
        </form> : tab === 'permissions' ? <div className="nexora-channel-permissions">
          <h2>Permissions</h2><p>Choose who can access this {isCategory ? 'category' : 'channel'}. Channel overrides take priority over category settings.</p>
          <div className="nexora-channel-permission-target"><select value={targetType} onChange={event => { setTargetType(event.target.value); setTargetId('') }}><option value="role">Role</option><option value="member">Member</option></select><select value={targetId} onChange={event => setTargetId(event.target.value)}><option value="">Choose {targetType}</option>{targetOptions.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div>
          {loading ? <p>Loading permissions…</p> : targetId ? permissionRows.map(permission => <div className="nexora-channel-permission-row" key={permission.key}><div><strong>{permission.label}</strong><small>{permission.description}</small></div><select value={permissionEffect(permission.key)} onChange={event => updatePermission(permission.key,event.target.value)}><option value="inherit">Inherit</option><option value="allow">Allow</option><option value="deny">Deny</option></select></div>) : <p>Select a {targetType} to configure its permissions.</p>}
          {!isCategory && <section className="nexora-channel-sync-panel">
            <div className="nexora-channel-sync-copy">
              <strong>{hasCategory ? (loading ? 'Checking sync status…' : isPermissionSynced ? 'Synced with category' : 'Not synced with category') : 'No category assigned'}</strong>
              <small>{hasCategory
                ? (loading
                  ? 'Checking whether this channel has custom permission overrides.'
                  : isPermissionSynced
                    ? 'This channel inherits category permissions automatically. Future category permission changes will apply here.'
                    : 'This channel has custom permission overrides. Category changes will not replace these until you sync.')
                : 'Move this channel into a category to inherit its permissions.'}</small>
            </div>
            {hasCategory && <button type="button" className="nexora-channel-sync-button" onClick={syncPermissions} disabled={loading || syncingPermissions || isPermissionSynced}>
              {syncingPermissions ? 'Syncing…' : loading ? 'Checking…' : isPermissionSynced ? 'Synced' : 'Sync Now'}
            </button>}
          </section>}
          {!isCategory && targetId && <section className="nexora-channel-permission-preview">
            <h3>Effective Access Preview</h3>
            <p>Shows the access this {targetType} will have after channel and category overrides are applied.</p>
            {previewLoading ? <p>Calculating effective access…</p> : <div className="nexora-channel-permission-preview-grid">{permissionPreview.map(item => {
              const definition = PERMISSIONS.find(permission => permission.key === item.permission)
              return <div key={item.permission}><span>{definition?.label || item.permission}</span><strong className={item.allowed ? 'is-allowed' : 'is-denied'}>{item.allowed ? 'Allowed' : 'Denied'}</strong></div>
            })}</div>}
          </section>}
          {isCategory && <p className="nexora-channel-permission-preview-note">These overrides are inherited by channels in this category unless a channel has its own override.</p>}
          <button className="nexora-channel-settings-save" onClick={savePermissions} disabled={busyPermission || !targetId}>{busyPermission ? 'Saving…' : 'Save Permissions'}</button>
        </div> : <div><h2>{tab === 'invites' ? 'Invites' : 'Integrations'}</h2><p>{tab === 'invites' ? 'Channel-specific invites will use the community invite manager.' : 'No channel integrations are connected yet.'}</p></div>}
      </main>
    </section>
    </div>
  </>
}
