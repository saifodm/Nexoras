import { useEffect, useRef, useState } from 'react'
import { MonitorUp, X, Monitor, AppWindow, Check, RefreshCw, Eye } from 'lucide-react'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
]

export default function ScreenSharePanel({ roomId, members = [], userId, signalChannel, openPickerRef, openPickerPendingRef, onLiveSharesChange, onLiveUsersChange }) {
  const [ready, setReady] = useState(false)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [watchersByHost, setWatchersByHost] = useState({})
  const [liveHosts, setLiveHosts] = useState({})
  const [joiningHosts, setJoiningHosts] = useState({})
  const [captureError, setCaptureError] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerTab, setPickerTab] = useState('screen')
  const [screenSources, setScreenSources] = useState([])
  const [selectedSourceId, setSelectedSourceId] = useState('')
  const [sourcesLoading, setSourcesLoading] = useState(false)
  const channelRef = useRef(null)
  const openSourcePickerRef = useRef(null)
  const streamRef = useRef(null)
  const remoteStreamsRef = useRef({})
  const liveHostsRef = useRef({})
  const peersRef = useRef(new Map())
  const pendingOffersRef = useRef(new Set())

  function sendSignal(targetId, payload) {
    const channel = channelRef.current
    if (!channel || !userId || !targetId) return Promise.resolve()
    return channel.send({ type: 'broadcast', event: 'screen-signal', payload: { from: userId, to: targetId, ...payload } })
  }

  function closePeer(peerId) {
    const peer = peersRef.current.get(peerId)
    if (peer) {
      peer.onicecandidate = null
      peer.ontrack = null
      peer.onconnectionstatechange = null
      peer.close()
      peersRef.current.delete(peerId)
    }
    pendingOffersRef.current.delete(peerId)
    if (remoteStreamsRef.current[peerId]) channelRef.current?.send({ type: 'broadcast', event: 'screen-watchers', payload: { hostId: peerId, viewerId: userId, watching: false } })
    setRemoteStreams(current => {
      if (!current[peerId]) return current
      const next = { ...current }
      delete next[peerId]
      remoteStreamsRef.current = next
      return next
    })
  }

  function makePeer(peerId) {
    const existing = peersRef.current.get(peerId)
    if (existing) return existing
    const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    const stream = streamRef.current
    if (stream) stream.getVideoTracks().forEach(track => peer.addTrack(track, stream))
    peer.pendingIce = []
    peer.onicecandidate = event => {
      if (event.candidate) sendSignal(peerId, { type: 'ice', candidate: event.candidate.toJSON() })
    }
    peer.ontrack = event => {
      const incoming = event.streams && event.streams[0]
      if (incoming) {
        setRemoteStreams(current => {
          const next = { ...current, [peerId]: incoming }
          remoteStreamsRef.current = next
          return next
        })
        setJoiningHosts(current => { const next = { ...current }; delete next[peerId]; return next })
        channelRef.current?.send({ type: 'broadcast', event: 'screen-watchers', payload: { hostId: peerId, viewerId: userId, watching: true } })
      }
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') closePeer(peerId)
    }
    peersRef.current.set(peerId, peer)
    return peer
  }

  async function offerTo(peerId) {
    if (!streamRef.current || !channelRef.current || !userId) return
    if (pendingOffersRef.current.has(peerId)) return
    pendingOffersRef.current.add(peerId)
    try {
      const peer = makePeer(peerId)
      if (peer.signalingState !== 'stable') return
      const offer = await peer.createOffer()
      await peer.setLocalDescription(offer)
      await sendSignal(peerId, { type: 'offer', description: peer.localDescription.toJSON() })
    } catch (error) {
      pendingOffersRef.current.delete(peerId)
      console.warn('Nexora screen-share offer failed:', error)
    }
  }

  async function handleSignal(payload) {
    if (!payload || payload.to !== userId || !payload.from || payload.from === userId) return
    if (payload.type === 'stop') { closePeer(payload.from); return }
    try {
      const peer = makePeer(payload.from)
      if (payload.type === 'offer' && payload.description) {
        await peer.setRemoteDescription(new RTCSessionDescription(payload.description))
        for (const candidate of peer.pendingIce) await peer.addIceCandidate(new RTCIceCandidate(candidate))
        peer.pendingIce = []
        const answer = await peer.createAnswer()
        await peer.setLocalDescription(answer)
        await sendSignal(payload.from, { type: 'answer', description: peer.localDescription.toJSON() })
      } else if (payload.type === 'answer' && payload.description) {
        if (peer.signalingState === 'have-local-offer') {
          await peer.setRemoteDescription(new RTCSessionDescription(payload.description))
          for (const candidate of peer.pendingIce) await peer.addIceCandidate(new RTCIceCandidate(candidate))
          peer.pendingIce = []
        }
      } else if (payload.type === 'ice' && payload.candidate) {
        if (peer.remoteDescription) await peer.addIceCandidate(new RTCIceCandidate(payload.candidate))
        else peer.pendingIce.push(payload.candidate)
      }
    } catch (error) {
      console.warn('Nexora screen-share signaling failed:', error)
    }
  }

  async function stopSharing() {
    const stream = streamRef.current
    if (!stream) return
    channelRef.current?.send({ type: 'broadcast', event: 'screen-live', payload: { hostId: userId, live: false } })
    const peerIds = Array.from(peersRef.current.keys())
    peerIds.forEach(peerId => {
      sendSignal(peerId, { type: 'stop' }).catch(() => {})
      closePeer(peerId)
    })
    stream.getTracks().forEach(track => track.stop())
    streamRef.current = null
    setLocalStream(null)
    setRemoteStreams({})
    remoteStreamsRef.current = {}
  }

  function joinLive(hostId) {
    if (!hostId || hostId === userId || remoteStreamsRef.current[hostId] || joiningHosts[hostId]) return
    setJoiningHosts(current => ({ ...current, [hostId]: true }))
    channelRef.current?.send({ type: 'broadcast', event: 'screen-join-live', payload: { hostId, viewerId: userId } })
  }

  function leaveLive(hostId) {
    if (!hostId) return
    channelRef.current?.send({ type: 'broadcast', event: 'screen-leave-live', payload: { hostId, viewerId: userId } })
    closePeer(hostId)
    setJoiningHosts(current => { const next = { ...current }; delete next[hostId]; return next })
  }

  async function openSourcePicker() {
    if (!ready || streamRef.current) return
    setCaptureError('')
    if (!window.nexoraDesktop?.getScreenSources) { setCaptureError('The Nexora desktop screen picker is unavailable. Please restart the desktop app and try again.'); return }
    setSourcesLoading(true)
    setPickerOpen(true)
    try {
      const sources = await window.nexoraDesktop.getScreenSources()
      setScreenSources(sources)
      const first = sources.find(source => source.type === 'screen') || sources[0]
      setSelectedSourceId(first?.id || '')
      if (!sources.length) setCaptureError('No screens or application windows were found.')
    } catch (error) { setCaptureError(error?.message || 'Could not load screen sources.') }
    finally { setSourcesLoading(false) }
  }


  async function attachLocalStream(stream) {
    const track = stream.getVideoTracks()[0]
    if (!track) { stream.getTracks().forEach(item => item.stop()); throw new Error('No screen video source was returned.') }
    streamRef.current = stream
    setLocalStream(stream)
    setPickerOpen(false)
    track.addEventListener('ended', stopSharing, { once: true })
    channelRef.current?.send({ type: 'broadcast', event: 'screen-live', payload: { hostId: userId, live: true } })
  }

  async function startSharing() {
    if (!ready || streamRef.current || !selectedSourceId) return
    setCaptureError('')
    const source = screenSources.find(item => item.id === selectedSourceId)
    if (!source) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: source.id, maxFrameRate: 30 } } })
      await attachLocalStream(stream)
    } catch (error) { console.error('Nexora screen capture failed:', error); setCaptureError(error?.message || 'Could not start screen sharing. Please try again.') }
  }
  useEffect(() => {
    if (!roomId || !userId || !signalChannel) return undefined
    let cancelled = false
    channelRef.current = signalChannel
    signalChannel.on('broadcast', { event: 'screen-signal' }, ({ payload }) => {
      if (!cancelled) handleSignal(payload)
    })
    signalChannel.on('broadcast', { event: 'screen-live' }, ({ payload }) => {
      if (cancelled || !payload?.hostId || payload.hostId === userId) return
      setLiveHosts(current => {
        const next = { ...current }
        if (payload.live) next[payload.hostId] = true
        else delete next[payload.hostId]
        liveHostsRef.current = next
        return next
      })
    })
    signalChannel.on('broadcast', { event: 'screen-live-query' }, ({ payload }) => {
      if (!cancelled && streamRef.current && payload?.viewerId && payload.viewerId !== userId) {
        signalChannel.send({ type: 'broadcast', event: 'screen-live-state', payload: { hostId: userId, viewerId: payload.viewerId, live: true } })
      }
    })
    signalChannel.on('broadcast', { event: 'screen-live-state' }, ({ payload }) => {
      if (cancelled || payload?.viewerId !== userId || !payload?.hostId) return
      setLiveHosts(current => {
        const next = { ...current }
        if (payload.live) next[payload.hostId] = true
        else delete next[payload.hostId]
        liveHostsRef.current = next
        return next
      })
    })
    signalChannel.on('broadcast', { event: 'screen-join-live' }, ({ payload }) => {
      if (!cancelled && payload?.hostId === userId && payload.viewerId && streamRef.current) offerTo(payload.viewerId)
    })
    signalChannel.on('broadcast', { event: 'screen-leave-live' }, ({ payload }) => {
      if (!cancelled && payload?.hostId === userId && payload.viewerId) {
        sendSignal(payload.viewerId, { type: 'stop' }).catch(() => {})
        closePeer(payload.viewerId)
      }
    })
    signalChannel.on('broadcast', { event: 'screen-watchers' }, ({ payload }) => {
      if (cancelled || !payload?.hostId || !payload.viewerId) return
      setWatchersByHost(current => {
        const viewers = new Set(current[payload.hostId] || [])
        if (payload.watching) viewers.add(payload.viewerId)
        else viewers.delete(payload.viewerId)
        return { ...current, [payload.hostId]: Array.from(viewers) }
      })
    })
    setReady(true)
    signalChannel.send({ type: 'broadcast', event: 'screen-live-query', payload: { viewerId: userId } })
    return () => {
      cancelled = true
      Object.keys(remoteStreamsRef.current).forEach(hostId => {
        channelRef.current?.send({ type: 'broadcast', event: 'screen-watchers', payload: { hostId, viewerId: userId, watching: false } })
        channelRef.current?.send({ type: 'broadcast', event: 'screen-leave-live', payload: { hostId, viewerId: userId } })
      })
      if (streamRef.current) channelRef.current?.send({ type: 'broadcast', event: 'screen-live', payload: { hostId: userId, live: false } })
      remoteStreamsRef.current = {}
      liveHostsRef.current = {}
      onLiveSharesChange?.({})
      onLiveUsersChange?.({})
      setReady(false)
      if (channelRef.current === signalChannel) channelRef.current = null
      peersRef.current.forEach(peer => peer.close())
      peersRef.current.clear()
      pendingOffersRef.current.clear()
      streamRef.current && streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
  }, [roomId, userId, signalChannel, onLiveSharesChange, onLiveUsersChange])

  openSourcePickerRef.current = openSourcePicker

  useEffect(() => {
    if (!openPickerRef) return undefined
    const requestOpen = () => {
      if (!ready) return
      if (openPickerPendingRef?.current) openPickerPendingRef.current = false
      openSourcePickerRef.current?.()
    }
    openPickerRef.current = ready ? requestOpen : null
    if (ready && openPickerPendingRef?.current) requestOpen()
    return () => {
      openPickerRef.current = null
    }
  }, [openPickerRef, openPickerPendingRef, ready])

  useEffect(() => {
    const shares = {}
    if (localStream && userId) shares[userId] = localStream
    Object.entries(remoteStreams).forEach(([hostId, stream]) => { shares[hostId] = stream })
    onLiveSharesChange?.(shares)
  }, [localStream, remoteStreams, userId, onLiveSharesChange])

  useEffect(() => {
    const activeUsers = { ...liveHosts }
    if (localStream && userId) activeUsers[userId] = true
    onLiveUsersChange?.(activeUsers)
  }, [liveHosts, localStream, userId, onLiveUsersChange])

  return <section className="nexora-screen-share-panel">
    <div className="nexora-screen-share-heading">
      <div><MonitorUp size={17}/><strong>VOICE CHANNEL</strong><span>{ready ? 'CONNECTED' : 'CONNECTING'}</span></div>
      {localStream
        ? <button type="button" className="stop" onClick={stopSharing}><X size={15}/> Stop sharing</button>
        : <button type="button" onClick={openSourcePicker} disabled={!ready || !roomId}><MonitorUp size={15}/> Share your screen</button>}
    </div>
    {captureError && <p className="nexora-screen-share-error" role="alert">{captureError}</p>}
    {!localStream && !Object.keys(remoteStreams).length && !Object.keys(liveHosts).length && <div className="nexora-live-empty-stage"><span><MonitorUp size={28}/></span><strong>No one is sharing their screen</strong><p>When someone goes live, their stream will appear here.</p><button type="button" onClick={openSourcePicker} disabled={!ready || !roomId}><MonitorUp size={16}/> Share your screen</button></div>}
    {Object.keys(liveHosts).length > 0 && <div className="nexora-live-invite-list">
      {Object.keys(liveHosts).map(hostId => {
        const host = members.find(member => member.user_id === hostId)
        const joined = Boolean(remoteStreams[hostId])
        return <article className="nexora-live-invite-card" key={hostId}>
          <div className="nexora-live-invite-avatar">{host?.avatar_url ? <img src={host.avatar_url} alt=""/> : (host?.display_name || 'N').slice(0,1).toUpperCase()}</div>
          <div className="nexora-live-invite-copy"><strong>{host?.display_name || 'Nexora member'} is live</strong><span>Screen sharing in this voice channel</span></div>
          {joined
            ? <button type="button" className="leave" onClick={() => leaveLive(hostId)}>Leave Live</button>
            : <button type="button" onClick={() => joinLive(hostId)} disabled={Boolean(joiningHosts[hostId])}>{joiningHosts[hostId] ? 'Joining…' : 'Join Live'}</button>}
        </article>
      })}
    </div>}
    {pickerOpen && <div className="nexora-screen-picker-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPickerOpen(false) }}>
      <section className="nexora-screen-picker" role="dialog" aria-modal="true" aria-labelledby="nexora-screen-picker-title">
        <header className="nexora-screen-picker-header"><div><span className="nexora-screen-picker-mark"><MonitorUp size={18}/></span><div><h2 id="nexora-screen-picker-title">Share your screen</h2><p>Select a screen or application to share with your voice room.</p></div></div><button type="button" aria-label="Close" onClick={() => setPickerOpen(false)}><X size={19}/></button></header>
        <div className="nexora-screen-picker-tabs"><button type="button" className={pickerTab === 'screen' ? 'active' : ''} onClick={() => setPickerTab('screen')}><Monitor size={16}/> Entire Screen</button><button type="button" className={pickerTab === 'window' ? 'active' : ''} onClick={() => setPickerTab('window')}><AppWindow size={16}/> Application Windows</button></div>
        <div className="nexora-screen-picker-content">
          {sourcesLoading ? <div className="nexora-screen-picker-loading"><RefreshCw size={20}/> Loading available screens…</div> : <div className="nexora-screen-picker-grid">
            {screenSources.filter(source => source.type === pickerTab).map(source => <button type="button" key={source.id} className={selectedSourceId === source.id ? 'nexora-screen-source selected' : 'nexora-screen-source'} onClick={() => setSelectedSourceId(source.id)}>
              <span className="nexora-screen-source-preview">{source.thumbnail ? <img src={source.thumbnail} alt=""/> : <span className="nexora-screen-source-fallback">{source.type === 'screen' ? <Monitor size={34}/> : <AppWindow size={34}/>}</span>}{selectedSourceId === source.id && <i><Check size={15}/></i>}</span>
              <span className="nexora-screen-source-name">{source.appIcon && <img src={source.appIcon} alt=""/>}{source.name}</span>
            </button>)}
            {!screenSources.some(source => source.type === pickerTab) && <div className="nexora-screen-picker-empty">{pickerTab === 'screen' ? 'No screens found.' : 'No application windows found.'}</div>}
          </div>}
        </div>
        <footer className="nexora-screen-picker-footer"><span>Only the selected screen or window will be shared.</span><div><button type="button" className="cancel" onClick={() => setPickerOpen(false)}>Cancel</button><button type="button" className="share" onClick={startSharing} disabled={!selectedSourceId || sourcesLoading}><MonitorUp size={16}/> Go Live</button></div></footer>
      </section>
    </div>}
    {(localStream || Object.keys(remoteStreams).length > 0) && <div className="nexora-live-stream-grid">
      {([...((localStream && userId) ? [[userId, localStream]] : []), ...Object.entries(remoteStreams)]).map(([hostId, stream]) => {
        const host = members.find(member => member.user_id === hostId)
        const viewerIds = watchersByHost[hostId] || []
        const viewerMembers = viewerIds.map(id => members.find(member => member.user_id === id)).filter(Boolean)
        return <article className="nexora-live-stream-card" key={hostId}>
          <div className="nexora-live-stream-video">
            <video autoPlay muted={hostId === userId} playsInline ref={element => { if (element && element.srcObject !== stream) { element.srcObject = stream; element.play().catch(() => {}) } }}/>
            <span className="nexora-live-pill"><i/> LIVE</span>
            <div className="nexora-live-stream-overlay">
              <div className="nexora-live-stream-owner"><span className="nexora-live-owner-avatar">{host?.avatar_url ? <img src={host.avatar_url} alt=""/> : (host?.display_name || 'N').slice(0,1).toUpperCase()}</span><strong>{host?.display_name || (hostId === userId ? 'You' : 'Nexora member')}</strong>{hostId === userId && <small>You're sharing your screen</small>}</div>
              <div className="nexora-live-viewers" title={`${viewerIds.length} watching`}><span className="nexora-live-viewer-avatars">{viewerMembers.slice(0,6).map(viewer => <span key={viewer.user_id} title={viewer.display_name}>{viewer.avatar_url ? <img src={viewer.avatar_url} alt=""/> : (viewer.display_name || 'N').slice(0,1).toUpperCase()}</span>)}</span><strong><Eye size={14}/> {viewerIds.length} watching</strong></div>
            </div>
          </div>
        </article>
      })}
    </div>}
  </section>
}
