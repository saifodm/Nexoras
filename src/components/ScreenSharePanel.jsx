import { useEffect, useRef, useState } from 'react'
import { MonitorUp, X, Monitor, AppWindow, Check, RefreshCw } from 'lucide-react'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
]

export default function ScreenSharePanel({ roomId, members = [], userId, signalChannel, openPickerRef, openPickerPendingRef }) {
  const [ready, setReady] = useState(false)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [captureError, setCaptureError] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerTab, setPickerTab] = useState('screen')
  const [screenSources, setScreenSources] = useState([])
  const [selectedSourceId, setSelectedSourceId] = useState('')
  const [sourcesLoading, setSourcesLoading] = useState(false)
  const channelRef = useRef(null)
  const openSourcePickerRef = useRef(null)
  const streamRef = useRef(null)
  const membersRef = useRef(members)
  const peersRef = useRef(new Map())
  const pendingOffersRef = useRef(new Set())
  membersRef.current = members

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
    setRemoteStreams(current => {
      if (!current[peerId]) return current
      const next = { ...current }
      delete next[peerId]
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
      if (incoming) setRemoteStreams(current => ({ ...current, [peerId]: incoming }))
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
    const peerIds = Array.from(peersRef.current.keys())
    peerIds.forEach(peerId => {
      sendSignal(peerId, { type: 'stop' }).catch(() => {})
      closePeer(peerId)
    })
    stream.getTracks().forEach(track => track.stop())
    streamRef.current = null
    setLocalStream(null)
    setRemoteStreams({})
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
    membersRef.current.filter(member => member.user_id !== userId).forEach(member => offerTo(member.user_id))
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
    setReady(true)
    return () => {
      cancelled = true
      setReady(false)
      if (channelRef.current === signalChannel) channelRef.current = null
      peersRef.current.forEach(peer => peer.close())
      peersRef.current.clear()
      pendingOffersRef.current.clear()
      streamRef.current && streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
  }, [roomId, userId, signalChannel])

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
    if (!ready || !localStream) return
    members.filter(member => member.user_id !== userId).forEach(member => offerTo(member.user_id))
  }, [ready, localStream, members, userId])

  return <section className="nexora-screen-share-panel">
    <div className="nexora-screen-share-heading">
      <div><MonitorUp size={17} /><strong>SCREEN SHARING</strong><span>{ready ? 'ROOM READY' : 'CONNECTING'}</span></div>
      {localStream
        ? <button type="button" className="stop" onClick={stopSharing}><X size={15} /> Stop sharing</button>
        : <button type="button" onClick={openSourcePicker} disabled={!ready || !roomId}><MonitorUp size={15} /> Share screen</button>}
    </div>
    {captureError && <p className="nexora-screen-share-error" role="alert">{captureError}</p>}
    {!localStream && !Object.keys(remoteStreams).length && <p className="nexora-screen-share-empty">Share your screen or an application window with everyone in this voice room.</p>}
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
    <div className="nexora-screen-share-grid">
      {localStream && <div className="nexora-screen-share-tile"><video autoPlay muted playsInline ref={element => { if (element && element.srcObject !== localStream) element.srcObject = localStream }} /><span>You · Sharing</span></div>}
      {Object.entries(remoteStreams).map(([peerId, stream]) => {
        const member = members.find(item => item.user_id === peerId)
        return <div className="nexora-screen-share-tile" key={peerId}><video autoPlay playsInline ref={element => { if (element && element.srcObject !== stream) { element.srcObject = stream; element.play().catch(() => {}) } }} /><span>{member ? member.display_name : 'Nexora member'} · Screen</span></div>
      })}
    </div>
  </section>
}
