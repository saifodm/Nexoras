import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, Film, FolderPlus, Image as ImageIcon, LoaderCircle, Lock, Plus, Search, Trash2, Upload, X } from 'lucide-react'

const BUCKET = 'nexora-media-gallery'
const PAGE_SIZE = 100
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
const VIDEO_TYPES = ['video/mp4', 'video/webm']
const ALLOWED_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES]

function formatBytes(bytes = 0) {
  if (!Number(bytes)) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / (1024 ** index)).toFixed(index > 1 ? 1 : 0)} ${units[index]}`
}

function safeFileName(name = '') {
  return name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-100) || 'media'
}

function isVideo(item) {
  return String(item.contentType || '').startsWith('video/')
}

export default function PremiumMediaGallery({ supabase, userId, isNexoraPlus, isNexoraPlusMax }) {
  const [albums, setAlbums] = useState([])
  const [selectedAlbumId, setSelectedAlbumId] = useState('')
  const [items, setItems] = useState([])
  const [usage, setUsage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [itemsLoading, setItemsLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [creatingAlbum, setCreatingAlbum] = useState(false)
  const [albumName, setAlbumName] = useState('')
  const [showAlbumForm, setShowAlbumForm] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)

  const fileLimit = isNexoraPlusMax ? 50 * 1024 * 1024 : 25 * 1024 * 1024
  const planLabel = isNexoraPlusMax ? 'PLUS MAX' : 'PLUS'

  const loadAlbums = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data, error: queryError } = await supabase
        .from('nexora_media_albums')
        .select('id, name, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
      if (queryError) throw queryError
      const rows = data || []
      setAlbums(rows)
      setSelectedAlbumId(current => rows.some(album => album.id === current) ? current : (rows[0]?.id || ''))
    } catch (err) {
      setError(err.message || 'Could not load your media albums.')
    } finally {
      setLoading(false)
    }
  }, [supabase, userId])

  useEffect(() => { loadAlbums() }, [loadAlbums])

  const loadUsage = useCallback(async albumRows => {
    let total = 0
    for (const album of albumRows) {
      let offset = 0
      while (true) {
        const { data, error: listError } = await supabase.storage.from(BUCKET).list(`${userId}/${album.id}`, {
          limit: PAGE_SIZE, offset, sortBy: { column: 'name', order: 'asc' }
        })
        if (listError) throw listError
        const files = (data || []).filter(file => file.name && file.metadata)
        total += files.reduce((sum, file) => sum + (Number(file.metadata?.size) || 0), 0)
        if ((data || []).length < PAGE_SIZE) break
        offset += PAGE_SIZE
      }
    }
    setUsage(total)
  }, [supabase, userId])

  const loadItems = useCallback(async () => {
    if (!selectedAlbumId) { setItems([]); return }
    setItemsLoading(true)
    setError('')
    try {
      const { data, error: listError } = await supabase.storage.from(BUCKET).list(`${userId}/${selectedAlbumId}`, {
        limit: PAGE_SIZE, sortBy: { column: 'created_at', order: 'desc' }
      })
      if (listError) throw listError
      const files = (data || []).filter(file => file.name && file.metadata)
      const signed = await Promise.all(files.map(async file => {
        const path = `${userId}/${selectedAlbumId}/${file.name}`
        const { data: signedData, error: signedError } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60)
        if (signedError) return null
        return {
          name: file.name,
          path,
          url: signedData.signedUrl,
          size: Number(file.metadata?.size) || 0,
          contentType: file.metadata?.mimetype || file.metadata?.contentType || '',
          createdAt: file.created_at || file.updated_at || null
        }
      }))
      setItems(signed.filter(Boolean))
    } catch (err) {
      setError(err.message || 'Could not load media from this album.')
      setItems([])
    } finally {
      setItemsLoading(false)
    }
  }, [supabase, userId, selectedAlbumId])

  useEffect(() => { loadItems() }, [loadItems])
  useEffect(() => {
    if (albums.length) loadUsage(albums).catch(err => setError(err.message || 'Could not calculate storage usage.'))
    else setUsage(0)
  }, [albums, loadUsage, items])

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? items.filter(item => item.name.toLowerCase().includes(term)) : items
  }, [items, search])

  async function createAlbum(event) {
    event.preventDefault()
    const name = albumName.trim()
    if (!name || creatingAlbum) return
    setCreatingAlbum(true)
    setError('')
    try {
      const { data, error: insertError } = await supabase.from('nexora_media_albums')
        .insert({ user_id: userId, name }).select('id, name, created_at').single()
      if (insertError) throw insertError
      setAlbums(current => [...current, data])
      setSelectedAlbumId(data.id)
      setAlbumName('')
      setShowAlbumForm(false)
    } catch (err) {
      setError(err.message || 'Could not create this album.')
    } finally {
      setCreatingAlbum(false)
    }
  }

  async function uploadFiles(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length || !selectedAlbumId || uploading) return
    const invalid = files.find(file => !ALLOWED_TYPES.includes(file.type))
    if (invalid) { setError('Use JPG, PNG, WebP, GIF, AVIF, MP4 or WebM files.'); return }
    const tooLarge = files.find(file => file.size > fileLimit)
    if (tooLarge) { setError(`Each file must be ${formatBytes(fileLimit)} or smaller on your ${planLabel} plan.`); return }
    setUploading(true)
    setError('')
    try {
      for (const file of files) {
        const path = `${userId}/${selectedAlbumId}/${crypto.randomUUID()}-${safeFileName(file.name)}`
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
          upsert: false, contentType: file.type, cacheControl: '3600'
        })
        if (uploadError) throw uploadError
      }
      await loadItems()
      await loadUsage(albums)
    } catch (err) {
      setError(err.message || 'One or more files could not be uploaded.')
      await loadItems()
    } finally {
      setUploading(false)
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete “${item.name}” from your Cloud Media Gallery?`)) return
    setError('')
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([item.path])
    if (removeError) { setError(removeError.message || 'Could not delete this file.'); return }
    setItems(current => current.filter(file => file.path !== item.path))
    setPreview(current => current?.path === item.path ? null : current)
    loadUsage(albums).catch(err => setError(err.message || 'Could not refresh storage usage.'))
  }

  async function deleteAlbum(album) {
    if (!window.confirm(`Delete the “${album.name}” album and all its media?`)) return
    setError('')
    try {
      let offset = 0
      while (true) {
        const { data, error: listError } = await supabase.storage.from(BUCKET).list(`${userId}/${album.id}`, { limit: PAGE_SIZE, offset })
        if (listError) throw listError
        const files = (data || []).filter(file => file.name && file.metadata)
        if (files.length) {
          const paths = files.map(file => `${userId}/${album.id}/${file.name}`)
          const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths)
          if (removeError) throw removeError
        }
        if ((data || []).length < PAGE_SIZE) break
      }
      const { error: deleteError } = await supabase.from('nexora_media_albums').delete().eq('id', album.id).eq('user_id', userId)
      if (deleteError) throw deleteError
      const next = albums.filter(row => row.id !== album.id)
      setAlbums(next)
      setSelectedAlbumId(next[0]?.id || '')
      setPreview(null)
    } catch (err) {
      setError(err.message || 'Could not delete this album.')
    }
  }

  if (!isNexoraPlus) return <section className="nexora-voice-settings-content nexora-media-gallery">
    <div className="nexora-voice-settings-heading"><span>PREMIUM CLOUD STORAGE</span><h1>Cloud Media Gallery</h1><p>Keep your personal images and videos organized in private Nexora albums.</p></div>
    <div className="nexora-media-locked"><span><Lock size={22}/></span><h2>Nexora Plus required</h2><p>The Cloud Media Gallery is included with Nexora Plus and Plus Max. Your files stay private to your account.</p><small>Open User Settings → Nexora Plus to view membership options.</small></div>
  </section>

  return <section className="nexora-voice-settings-content nexora-media-gallery">
    <div className="nexora-voice-settings-heading"><span>PRIVATE PREMIUM STORAGE · {planLabel}</span><h1>Cloud Media Gallery</h1><p>Store your images and videos in private albums, separate from chat attachments and profile uploads.</p></div>
    <div className="nexora-media-summary">
      <div className="nexora-media-summary-icon"><ImageIcon size={21}/></div>
      <div className="nexora-media-summary-copy"><strong>Cloud storage used</strong><span>{formatBytes(usage)} across {albums.length} {albums.length === 1 ? 'album' : 'albums'}</span></div>
      <div className="nexora-media-limit"><strong>{formatBytes(fileLimit)}</strong><span>maximum per file</span></div>
    </div>
    <div className="nexora-media-toolbar">
      <div className="nexora-media-albums">
        {albums.map(album => <div className={selectedAlbumId === album.id ? 'nexora-media-album is-active' : 'nexora-media-album'} key={album.id}>
          <button type="button" onClick={() => setSelectedAlbumId(album.id)}><FolderPlus size={14}/><span>{album.name}</span></button>
          <button type="button" className="nexora-media-album-delete" title={`Delete ${album.name} album`} onClick={() => deleteAlbum(album)}><Trash2 size={13}/></button>
        </div>)}
        <button type="button" className="nexora-media-add-album" onClick={() => setShowAlbumForm(value => !value)}><Plus size={15}/> New album</button>
      </div>
      <div className="nexora-media-actions">
        <label className="nexora-media-upload-button"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm" multiple disabled={!selectedAlbumId || uploading} onChange={uploadFiles}/>{uploading ? <LoaderCircle className="spin" size={16}/> : <Upload size={16}/>} {uploading ? 'Uploading…' : 'Upload media'}</label>
        <div className="nexora-media-search"><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search this album…"/></div>
      </div>
    </div>
    {showAlbumForm && <form className="nexora-media-create-album" onSubmit={createAlbum}><input autoFocus value={albumName} onChange={event => setAlbumName(event.target.value)} maxLength={32} placeholder="Album name" required/><button type="submit" disabled={creatingAlbum || !albumName.trim()}>{creatingAlbum ? 'Creating…' : 'Create album'}</button><button type="button" onClick={() => setShowAlbumForm(false)} aria-label="Cancel"><X size={15}/></button></form>}
    {error && <div className="nexora-media-error"><AlertCircle size={15}/>{error}</div>}
    {loading ? <div className="nexora-media-empty"><LoaderCircle className="spin" size={22}/> Loading your albums…</div> : !albums.length ? <div className="nexora-media-empty"><FolderPlus size={25}/><strong>Your gallery is ready</strong><span>Create your first album to start organizing your media.</span><button type="button" onClick={() => setShowAlbumForm(true)}>Create an album</button></div> : itemsLoading ? <div className="nexora-media-empty"><LoaderCircle className="spin" size={22}/> Loading album media…</div> : !filteredItems.length ? <div className="nexora-media-empty"><ImageIcon size={25}/><strong>{search ? 'No matching media' : 'This album is empty'}</strong><span>{search ? 'Try another search.' : 'Upload images or videos to fill this album.'}</span></div> : <div className="nexora-media-grid">
      {filteredItems.map(item => <article className="nexora-media-card" key={item.path}>
        <button type="button" className="nexora-media-preview" onClick={() => setPreview(item)} aria-label={`Preview ${item.name}`}>
          {isVideo(item) ? <><video src={item.url} muted preload="metadata"/><span className="nexora-media-video-mark"><Film size={18}/></span></> : <img src={item.url} alt={item.name} loading="lazy"/>}
        </button>
        <div className="nexora-media-card-footer"><span title={item.name}>{item.name.replace(/^[0-9a-f-]{20,}-/i, '')}</span><small>{formatBytes(item.size)}</small><button type="button" title="Delete media" onClick={() => deleteItem(item)}><Trash2 size={14}/></button></div>
      </article>)}
    </div>}
    <div className="nexora-media-privacy-note"><Lock size={14}/><span>Private to your account. Gallery files use signed preview links and are not published as public URLs.</span></div>
    {preview && <div className="nexora-media-lightbox" role="dialog" aria-modal="true" aria-label="Media preview" onMouseDown={event => { if (event.target === event.currentTarget) setPreview(null) }}>
      <button type="button" className="nexora-media-lightbox-close" onClick={() => setPreview(null)} aria-label="Close preview"><X size={20}/></button>
      {isVideo(preview) ? <video src={preview.url} controls autoPlay playsInline/> : <img src={preview.url} alt={preview.name}/>}
      <span>{preview.name}</span>
    </div>}
  </section>
}
