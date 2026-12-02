import { useEffect, useRef, useState } from 'react'
import { MonitorUp, X } from 'lucide-react'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
]

export default function ScreenSharePanel({ roomId, members = [], userId, signalChannel }) {
  const [ready, setReady] = useState(false)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [captureError, setCaptureError] = useState('')
  const channelRef = useRef(null)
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

  async function startSharing() {
    if (!ready || streamRef.current) return
    setCaptureError('')
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setCaptureError('Screen sharing is not available in this app environment.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false
      })
      const track = stream.getVideoTracks()[0]
      if (!track) {
        stream.getTracks().forEach(item => item.stop())
        throw new Error('No screen video source was returned.')
      }
      streamRef.current = stream
      setLocalStream(stream)
      track.addEventListener('ended', stopSharing, { once: true })
      membersRef.current.filter(member => member.user_id !== userId).forEach(member => offerTo(member.user_id))
    } catch (error) {
      if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
        setCaptureError('Screen sharing was cancelled.')
      } else {
        console.error('Nexora screen capture failed:', error)
        setCaptureError(error?.message || 'Could not start screen sharing. Please try again.')
      }
    }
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
      signalChannel.off('broadcast', { event: 'screen-signal' })
      setReady(false)
      if (channelRef.current === signalChannel) channelRef.current = null
      peersRef.current.forEach(peer => peer.close())
      peersRef.current.clear()
      pendingOffersRef.current.clear()
      streamRef.current && streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
  }, [roomId, userId, signalChannel])

  useEffect(() => {
    if (!ready || !localStream) return
    members.filter(member => member.user_id !== userId).forEach(member => offerTo(member.user_id))
  }, [ready, localStream, members, userId])

  return <section className="nexora-screen-share-panel">
    <div className="nexora-screen-share-heading">
      <div><MonitorUp size={17} /><strong>SCREEN SHARING</strong><span>{ready ? 'ROOM READY' : 'CONNECTING'}</span></div>
      {localStream
        ? <button type="button" className="stop" onClick={stopSharing}><X size={15} /> Stop sharing</button>
        : <button type="button" onClick={startSharing} disabled={!ready || !roomId}><MonitorUp size={15} /> Share screen</button>}
    </div>
    {captureError && <p className="nexora-screen-share-error" role="alert">{captureError}</p>}
    {!localStream && !Object.keys(remoteStreams).length && <p className="nexora-screen-share-empty">Share your screen or an application window with everyone in this voice room.</p>}
    <div className="nexora-screen-share-grid">
      {localStream && <div className="nexora-screen-share-tile"><video autoPlay muted playsInline ref={element => { if (element && element.srcObject !== localStream) element.srcObject = localStream }} /><span>You · Sharing</span></div>}
      {Object.entries(remoteStreams).map(([peerId, stream]) => {
        const member = members.find(item => item.user_id === peerId)
        return <div className="nexora-screen-share-tile" key={peerId}><video autoPlay playsInline ref={element => { if (element && element.srcObject !== stream) { element.srcObject = stream; element.play().catch(() => {}) } }} /><span>{member ? member.display_name : 'Nexora member'} · Screen</span></div>
      })}
    </div>
  </section>
}
