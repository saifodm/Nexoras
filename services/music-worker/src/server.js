import { createClient } from '@supabase/supabase-js'
import wrtc from '@roamhq/wrtc'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ffmpegPath = require('ffmpeg-static')
const { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, nonstandard } = wrtc
const { RTCAudioSource } = nonstandard

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
for (const name of required) {
  if (!process.env[name]) throw new Error('Missing required environment variable: ' + name)
}
if (!ffmpegPath) throw new Error('ffmpeg-static could not locate an FFmpeg binary.')

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
})
const BOT_USER_ID = process.env.NEXORA_MUSIC_BOT_ID || '00000000-0000-4000-8000-000000000001'
const BOT_NAME = process.env.NEXORA_MUSIC_BOT_NAME || 'Nexora Music'
const RECONCILE_MS = Math.max(10000, Number(process.env.RECONCILE_MS) || 30000)
const rooms = new Map()
const roomStates = new Map()

const idleState = () => ({ current: null, queue: [], status: 'idle', offset: 0 })
const log = (...args) => console.log(new Date().toISOString(), ...args)

function safeAudioUrl(raw) {
  let url
  try { url = new URL(String(raw || '')) } catch { return null }
  if (url.protocol !== 'https:' || url.username || url.password) return null
  if (/(^|\.)(youtube\.com|youtu\.be|googlevideo\.com)$/i.test(url.hostname)) return null
  if (!/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i.test(url.pathname)) return null
  return url.href
}

function sendSignal(room, target, signal) {
  return room.channel.send({
    type: 'broadcast',
    event: 'webrtc-signal',
    payload: { from: BOT_USER_ID, to: target, ...signal }
  })
}

function closePeer(room, userId) {
  const peer = room.peers.get(userId)
  if (!peer) return
  peer.connection.onicecandidate = null
  peer.connection.ontrack = null
  try { peer.connection.close() } catch {}
  try { peer.source?.onData && peer.track?.stop() } catch {}
  room.peers.delete(userId)
}

function createPeer(room, userId) {
  if (room.peers.has(userId)) return room.peers.get(userId)
  const connection = new RTCPeerConnection({
    iceCandidatePoolSize: 2,
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  })
  const source = new RTCAudioSource()
  const track = source.createTrack()
  connection.addTrack(track)
  const peer = { connection, source, track, pendingIce: [] }
  room.peers.set(userId, peer)

  connection.onicecandidate = event => {
    if (event.candidate) sendSignal(room, userId, {
      signalType: 'ice',
      candidate: event.candidate.toJSON()
    }).catch(error => log('ICE send failed', room.id, userId, error.message))
  }
  connection.onconnectionstatechange = () => {
    log('Peer state', room.id, userId, connection.connectionState)
    if (['failed', 'closed'].includes(connection.connectionState)) closePeer(room, userId)
  }
  return peer
}

async function flushIce(peer) {
  const queued = peer.pendingIce.splice(0)
  for (const candidate of queued) await peer.connection.addIceCandidate(new RTCIceCandidate(candidate))
}

async function handleSignal(room, payload) {
  if (!payload || payload.to !== BOT_USER_ID || !payload.from || payload.from === BOT_USER_ID) return
  const peer = createPeer(room, payload.from)
  try {
    if (payload.signalType === 'offer' && payload.description) {
      await peer.connection.setRemoteDescription(new RTCSessionDescription(payload.description))
      await flushIce(peer)
      const answer = await peer.connection.createAnswer()
      await peer.connection.setLocalDescription(answer)
      await sendSignal(room, payload.from, {
        signalType: 'answer',
        description: peer.connection.localDescription.toJSON()
      })
    } else if (payload.signalType === 'answer' && payload.description) {
      if (peer.connection.signalingState === 'have-local-offer') {
        await peer.connection.setRemoteDescription(new RTCSessionDescription(payload.description))
        await flushIce(peer)
      }
    } else if (payload.signalType === 'ice' && payload.candidate) {
      if (peer.connection.remoteDescription) await peer.connection.addIceCandidate(new RTCIceCandidate(payload.candidate))
      else peer.pendingIce.push(payload.candidate)
    }
  } catch (error) {
    log('WebRTC negotiation failed', room.id, payload.from, error.message)
  }
}

async function startOffer(room, userId) {
  if (BOT_USER_ID.localeCompare(userId) >= 0) return
  const peer = createPeer(room, userId)
  if (peer.connection.signalingState !== 'stable') return
  try {
    const offer = await peer.connection.createOffer()
    await peer.connection.setLocalDescription(offer)
    await sendSignal(room, userId, {
      signalType: 'offer',
      description: peer.connection.localDescription.toJSON()
    })
  } catch (error) {
    log('Offer failed', room.id, userId, error.message)
    closePeer(room, userId)
  }
}

function getState(roomId) {
  return roomStates.get(roomId) || idleState()
}

async function publishState(room) {
  const state = getState(room.id)
  await room.channel.send({
    type: 'broadcast',
    event: 'music-state',
    payload: { room_id: room.id, user_id: BOT_USER_ID, state }
  })
}

function stopAudio(room) {
  if (room.ffmpeg) {
    room.ffmpeg.stdout?.removeAllListeners()
    room.ffmpeg.kill('SIGKILL')
    room.ffmpeg = null
  }
  room.audioBuffer = Buffer.alloc(0)
}

function feedAudio(room, chunk) {
  room.audioBuffer = Buffer.concat([room.audioBuffer, chunk])
  const frameBytes = 960 * 2 * 2
  while (room.audioBuffer.length >= frameBytes) {
    const frame = room.audioBuffer.subarray(0, frameBytes)
    room.audioBuffer = room.audioBuffer.subarray(frameBytes)
    const samples = new Int16Array(frameBytes / 2)
    for (let i = 0; i < samples.length; i++) samples[i] = frame.readInt16LE(i * 2)
    for (const peer of room.peers.values()) {
      try {
        peer.source.onData({
          samples,
          sampleRate: 48000,
          bitsPerSample: 16,
          channelCount: 2,
          numberOfFrames: 960
        })
      } catch (error) {
        log('Audio frame error', room.id, error.message)
      }
    }
  }
}

function playTrack(room, track) {
  stopAudio(room)
  const args = [
    '-nostdin', '-hide_banner', '-loglevel', 'error',
    '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '5',
    '-i', track.url, '-vn', '-f', 's16le', '-acodec', 'pcm_s16le',
    '-ar', '48000', '-ac', '2', 'pipe:1'
  ]
  const process = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
  room.ffmpeg = process
  process.stdout.on('data', chunk => feedAudio(room, chunk))
  process.stderr.on('data', chunk => {
    const message = chunk.toString().trim()
    if (message) log('FFmpeg', room.id, message.slice(0, 400))
  })
  process.on('error', error => log('FFmpeg process error', room.id, error.message))
  process.on('close', code => {
    if (room.ffmpeg !== process) return
    room.ffmpeg = null
    if (code !== 0) log('FFmpeg exited', room.id, code)
    advanceQueue(room).catch(error => log('Queue advance failed', room.id, error.message))
  })
}

async function advanceQueue(room) {
  const current = getState(room.id)
  const [next, ...queue] = current.queue
  if (!next) {
    roomStates.set(room.id, idleState())
  } else {
    const state = { current: { ...next, startedAt: Date.now() }, queue, status: 'playing', offset: 0 }
    roomStates.set(room.id, state)
    playTrack(room, next)
  }
  await publishState(room)
}

async function executeCommand(room, payload) {
  const command = String(payload?.command || '').trim()
  const sender = String(payload?.user_id || '')
  if (!sender || !command.startsWith('/')) return
  const presence = room.channel.presenceState()
  const isInRoom = Object.entries(presence).some(([key, entries]) =>
    key === sender || (entries || []).some(entry => entry.user_id === sender)
  )
  if (!isInRoom) return

  const [action, ...args] = command.split(/\s+/)
  const state = getState(room.id)
  if (action === '/play') {
    const url = safeAudioUrl(args.join(' '))
    if (!url) {
      log('Rejected unsupported audio URL', room.id, sender)
      return
    }
    const track = { url, title: decodeURIComponent(new URL(url).pathname.split('/').pop() || 'Audio stream').replace(/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i, '') }
    if (!state.current || state.status === 'idle') {
      roomStates.set(room.id, { current: { ...track, startedAt: Date.now() }, queue: state.queue, status: 'playing', offset: 0 })
      playTrack(room, track)
    } else {
      roomStates.set(room.id, { ...state, queue: [...state.queue, track].slice(0, 50) })
    }
  } else if (action === '/pause') {
    if (room.ffmpeg && state.status === 'playing') {
      room.ffmpeg.stdout.pause()
      roomStates.set(room.id, { ...state, status: 'paused' })
    }
  } else if (action === '/resume') {
    if (room.ffmpeg && state.status === 'paused') {
      room.ffmpeg.stdout.resume()
      roomStates.set(room.id, { ...state, status: 'playing' })
    }
  } else if (action === '/skip') {
    stopAudio(room)
    await advanceQueue(room)
    return
  } else if (action === '/stop') {
    stopAudio(room)
    roomStates.set(room.id, idleState())
  } else if (action === '/queue') {
    // The current state broadcast is the queue response shown by the voice panel.
  } else {
    return
  }
  await publishState(room)
}

async function joinRoom(roomId, communityId) {
  if (rooms.has(roomId)) return
  const channel = supabase.channel('nexora-voice:' + roomId, {
    config: { private: true, presence: { key: BOT_USER_ID }, broadcast: { self: false } }
  })
  const room = { id: roomId, communityId, channel, peers: new Map(), ffmpeg: null, audioBuffer: Buffer.alloc(0) }
  rooms.set(roomId, room)
  channel.on('broadcast', { event: 'webrtc-signal' }, ({ payload }) => handleSignal(room, payload))
  channel.on('broadcast', { event: 'music-command' }, ({ payload }) => {
    if (payload?.community_id === communityId) executeCommand(room, payload).catch(error => log('Command failed', roomId, error.message))
  })
  channel.on('broadcast', { event: 'music-sync-request' }, ({ payload }) => {
    if (payload?.room_id === roomId) publishState(room).catch(error => log('State sync failed', roomId, error.message))
  })
  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState()
    const ids = new Set(Object.entries(state).flatMap(([key, entries]) =>
      (entries || []).map(entry => entry.user_id || key)
    ))
    for (const id of ids) if (id !== BOT_USER_ID) startOffer(room, id).catch(error => log('Peer offer failed', roomId, error.message))
    for (const id of room.peers.keys()) if (!ids.has(id)) closePeer(room, id)
  })
  channel.subscribe(async status => {
    if (status === 'SUBSCRIBED') {
      await channel.track({
        user_id: BOT_USER_ID,
        display_name: BOT_NAME,
        avatar_url: null,
        joined_at: new Date().toISOString(),
        mic_muted: true,
        deafened: false,
        is_speaking: false,
        is_bot: true
      })
      log('Joined voice room', roomId)
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      log('Voice room subscription failed', roomId, status)
    }
  })
}

async function leaveRoom(roomId) {
  const room = rooms.get(roomId)
  if (!room) return
  stopAudio(room)
  for (const id of [...room.peers.keys()]) closePeer(room, id)
  try { await supabase.removeChannel(room.channel) } catch {}
  rooms.delete(roomId)
  roomStates.delete(roomId)
  log('Left voice room', roomId)
}

async function reconcileRooms() {
  const { data: installs, error: installError } = await supabase
    .from('community_bots').select('community_id').eq('bot_key', 'nexora-music')
  if (installError) throw installError
  const communityIds = [...new Set((installs || []).map(row => row.community_id))]
  let desired = []
  if (communityIds.length) {
    const { data, error } = await supabase.from('channels')
      .select('id, community_id, type')
      .in('community_id', communityIds)
      .in('type', ['voice', 'stage'])
    if (error) throw error
    desired = data || []
  }
  const wanted = new Map(desired.map(room => [room.id, room.community_id]))
  for (const roomId of rooms.keys()) if (!wanted.has(roomId)) await leaveRoom(roomId)
  for (const [roomId, communityId] of wanted) await joinRoom(roomId, communityId)
}

async function main() {
  log('Starting Nexora Music worker', { botUserId: BOT_USER_ID })
  await reconcileRooms()
  setInterval(() => reconcileRooms().catch(error => log('Room reconciliation failed', error.message)), RECONCILE_MS)
}

main().catch(error => {
  log('Fatal startup error', error)
  process.exitCode = 1
})

process.on('SIGTERM', async () => {
  for (const roomId of [...rooms.keys()]) await leaveRoom(roomId)
  process.exit(0)
})
