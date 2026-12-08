import { createClient } from '@supabase/supabase-js'
import wrtc from '@roamhq/wrtc'
import { spawn } from 'node:child_process'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createRequire } from 'node:module'
import { resolveMusicTrack } from './providers/index.js'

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

function stopAudio(room, reason = 'requested') {
  if (room.ffmpeg) {
    const process = room.ffmpeg
    log('Stopping FFmpeg', room.id, { pid: process.pid, reason })
    room.ffmpegController?.abort()
    process.stdout?.removeAllListeners()
    process.kill('SIGKILL')
    room.ffmpeg = null
    room.ffmpegController = null
  }
  if (room.audioTimer) clearInterval(room.audioTimer)
  room.audioTimer = null
  room.audioFinished = false
  room.audioChunks = []
  room.audioBufferBytes = 0
  room.audioChunkOffset = 0
}

const AUDIO_FRAME_BYTES = 480 * 2 * 2
const AUDIO_FRAME_INTERVAL_MS = 10
const AUDIO_BUFFER_HIGH_WATER_BYTES = 384000
const AUDIO_BUFFER_LOW_WATER_BYTES = 96000

function takeAudioFrame(room) {
  if (room.audioBufferBytes < AUDIO_FRAME_BYTES) return null

  const frame = Buffer.allocUnsafe(AUDIO_FRAME_BYTES)
  let written = 0
  while (written < AUDIO_FRAME_BYTES && room.audioChunks.length) {
    const chunk = room.audioChunks[0]
    const available = chunk.length - room.audioChunkOffset
    const take = Math.min(available, AUDIO_FRAME_BYTES - written)
    chunk.copy(frame, written, room.audioChunkOffset, room.audioChunkOffset + take)
    written += take
    room.audioChunkOffset += take
    room.audioBufferBytes -= take

    if (room.audioChunkOffset >= chunk.length) {
      room.audioChunks.shift()
      room.audioChunkOffset = 0
    }
  }

  return written === AUDIO_FRAME_BYTES ? frame : null
}

function sendNextAudioFrame(room) {
  const frame = takeAudioFrame(room)
  if (frame) {
    const samples = new Int16Array(AUDIO_FRAME_BYTES / 2)
    for (let i = 0; i < samples.length; i++) samples[i] = frame.readInt16LE(i * 2)
    for (const peer of room.peers.values()) {
      try {
        peer.source.onData({
          samples,
          sampleRate: 48000,
          bitsPerSample: 16,
          channelCount: 2,
          numberOfFrames: 480
        })
      } catch (error) {
        log('Audio frame error', room.id, error.message)
      }
    }

    if (room.ffmpeg?.stdout?.isPaused() && room.audioBufferBytes <= AUDIO_BUFFER_LOW_WATER_BYTES) {
      room.ffmpeg.stdout.resume()
    }
    return
  }

  if (room.audioFinished) {
    if (room.audioTimer) clearInterval(room.audioTimer)
    room.audioTimer = null
    room.audioFinished = false
    room.audioChunks = []
    room.audioBufferBytes = 0
    room.audioChunkOffset = 0
    log('Audio playback frames drained', room.id)
    advanceQueue(room).catch(error => log('Queue advance failed', room.id, error.message))
  }
}

function feedAudio(room, chunk) {
  room.audioChunks.push(chunk)
  room.audioBufferBytes += chunk.length

  // Keep the worker's decoded-audio queue bounded. Buffer.concat() on every
  // FFmpeg chunk repeatedly copied the entire backlog and caused avoidable CPU
  // work while long tracks were being decoded.
  if (room.audioBufferBytes >= AUDIO_BUFFER_HIGH_WATER_BYTES) {
    room.ffmpeg?.stdout?.pause()
  }

  if (!room.audioTimer) {
    room.audioTimer = setInterval(
      () => sendNextAudioFrame(room),
      AUDIO_FRAME_INTERVAL_MS
    )
  }
}

function playTrack(room, track) {
  stopAudio(room, 'replaced-by-next-track')
  // Fetch HTTPS audio with Node's TLS stack and pipe the bytes to FFmpeg.
  // This avoids FFmpeg's own HTTPS input path, which can segfault with some
  // ffmpeg-static builds when opening remote HTTPS media.
  const args = [
    '-nostdin', '-hide_banner', '-loglevel', 'error',
    '-i', 'pipe:0', '-vn', '-f', 's16le', '-acodec', 'pcm_s16le',
    '-ar', '48000', '-ac', '2', 'pipe:1'
  ]
  const startedAt = Date.now()
  let audioBytes = 0
  const controller = new AbortController()
  const process = spawn(ffmpegPath, args, { stdio: ['pipe', 'pipe', 'pipe'] })
  room.ffmpeg = process
  room.ffmpegController = controller
  log('FFmpeg started', room.id, { pid: process.pid, title: track.title, provider: track.provider, input: 'node-fetch-pipe' })
  process.stdout.on('data', chunk => {
    audioBytes += chunk.length
    feedAudio(room, chunk)
  })
  process.stderr.on('data', chunk => {
    const message = chunk.toString().trim()
    if (message) log('FFmpeg stderr', room.id, message.slice(0, 1000))
  })
  process.on('error', error => log('FFmpeg process error', room.id, { pid: process.pid, message: error.message }))
  process.on('close', (code, signal) => {
    const wasCurrentProcess = room.ffmpeg === process
    log('FFmpeg closed', room.id, {
      pid: process.pid,
      code,
      signal,
      audioBytes,
      durationMs: Date.now() - startedAt,
      wasCurrentProcess
    })
    if (!wasCurrentProcess) return
    room.ffmpeg = null
    room.ffmpegController = null
    room.audioFinished = true
    if (!room.audioTimer) sendNextAudioFrame(room)
  })

  ;(async () => {
    try {
      const response = await fetch(track.url, { signal: controller.signal, redirect: 'follow' })
      const finalUrl = new URL(response.url || track.url)
      if (finalUrl.protocol !== 'https:' || !response.ok || !response.body) {
        throw new Error('Audio source returned an invalid HTTPS response (HTTP ' + response.status + ').')
      }
      const declaredLength = Number(response.headers.get('content-length') || 0)
      const maxBytes = 100 * 1024 * 1024
      if (declaredLength > maxBytes) throw new Error('Audio file exceeds the 100 MB playback limit.')
      let receivedBytes = 0
      const limiter = new Transform({
        transform(chunk, encoding, callback) {
          receivedBytes += chunk.length
          if (receivedBytes > maxBytes) callback(new Error('Audio file exceeds the 100 MB playback limit.'))
          else callback(null, chunk)
        }
      })
      await pipeline(Readable.fromWeb(response.body), limiter, process.stdin, { signal: controller.signal })
    } catch (error) {
      if (controller.signal.aborted) return
      log('Audio source stream failed', room.id, { pid: process.pid, message: error.message })
      try { process.kill('SIGKILL') } catch {}
    }
  })()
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
  let state = getState(room.id)
  if (action === '/play') {
    let track
    try {
      track = resolveMusicTrack(args.join(' '))
    } catch (error) {
      log('Rejected music source', room.id, sender, error.message)
      await room.channel.send({
        type: 'broadcast',
        event: 'music-error',
        payload: { room_id: room.id, user_id: sender, message: error.message }
      })
      return
    }

    // Voice presence alone never activates the bot. A valid /play request does.
    room.botActive = true
    await trackMusicBot(room)
    const activeHumans = [...new Set(Object.entries(room.channel.presenceState()).flatMap(([key, entries]) =>
      (entries || []).map(entry => entry.user_id || key).filter(id => id && id !== BOT_USER_ID)
    ))]
    await Promise.all(activeHumans.map(id => startOffer(room, id)))
    state = getState(room.id)

    if (!state.current || state.status === 'idle') {
      roomStates.set(room.id, { current: { ...track, startedAt: Date.now() }, queue: state.queue, status: 'playing', offset: 0 })
      playTrack(room, track)
    } else {
      roomStates.set(room.id, { ...state, queue: [...state.queue, track].slice(0, 50) })
    }
  } else if (!room.botActive) {
    return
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
    stopAudio(room, 'skip-command')
    await advanceQueue(room)
    return
  } else if (action === '/stop') {
    stopAudio(room, 'stop-command')
    roomStates.set(room.id, idleState())
    room.botActive = false
    for (const id of [...room.peers.keys()]) closePeer(room, id)
    if (room.botTracked) {
      room.botTracked = false
      await room.channel.untrack()
      log('Left voice room after /stop', room.id)
    }
  } else if (action === '/queue') {
    // The current state broadcast is the queue response shown by the voice panel.
  } else {
    return
  }
  await publishState(room)
}

async function trackMusicBot(room) {
  if (room.botTracked) return
  room.botTracked = true
  try {
    await room.channel.track({
      user_id: BOT_USER_ID,
      display_name: BOT_NAME,
      avatar_url: null,
      joined_at: new Date().toISOString(),
      mic_muted: false,
      deafened: false,
      is_speaking: false,
      is_bot: true
    })
    log('Joined voice room on music command', room.id)
  } catch (error) {
    room.botTracked = false
    throw error
  }
}

async function syncRoomPresence(room) {
  if (room.presenceSyncRunning) return
  room.presenceSyncRunning = true
  try {
    const presence = room.channel.presenceState()
    const humanIds = new Set(Object.entries(presence).flatMap(([key, entries]) =>
      (entries || []).map(entry => entry.user_id || key).filter(id => id && id !== BOT_USER_ID)
    ))

    if (humanIds.size > 0 && room.botActive) {
      await trackMusicBot(room)
      for (const id of humanIds) startOffer(room, id).catch(error => log('Peer offer failed', room.id, error.message))
      for (const id of room.peers.keys()) if (!humanIds.has(id)) closePeer(room, id)
    } else {
      for (const id of [...room.peers.keys()]) closePeer(room, id)
      if (room.botTracked) {
        room.botTracked = false
        await room.channel.untrack()
        log('Left voice room after music session', room.id)
      }
      if (humanIds.size === 0) {
        room.botActive = false
        stopAudio(room, 'last-human-left')
        roomStates.delete(room.id)
      }
    }
  } finally {
    room.presenceSyncRunning = false
  }
}

async function joinRoom(roomId, communityId) {
  if (rooms.has(roomId)) return
  const channel = supabase.channel('nexora-voice:' + roomId, {
    config: { private: true, presence: { key: BOT_USER_ID }, broadcast: { self: false } }
  })
  const room = { id: roomId, communityId, channel, peers: new Map(), ffmpeg: null, ffmpegController: null, audioChunks: [], audioBufferBytes: 0, audioChunkOffset: 0, audioTimer: null, audioFinished: false, botTracked: false, botActive: false, presenceSyncRunning: false }
  rooms.set(roomId, room)
  channel.on('broadcast', { event: 'webrtc-signal' }, ({ payload }) => handleSignal(room, payload))
  channel.on('broadcast', { event: 'music-command' }, ({ payload }) => {
    if (payload?.community_id === communityId) executeCommand(room, payload).catch(error => log('Command failed', roomId, error.message))
  })
  channel.on('broadcast', { event: 'music-sync-request' }, ({ payload }) => {
    if (payload?.room_id === roomId) publishState(room).catch(error => log('State sync failed', roomId, error.message))
  })
  channel.on('presence', { event: 'sync' }, () => {
    syncRoomPresence(room).catch(error => log('Presence sync failed', roomId, error.message))
  })
  channel.subscribe(async status => {
    if (status === 'SUBSCRIBED') {
      log('Monitoring voice room', roomId)
      await syncRoomPresence(room)
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      log('Voice room subscription failed', roomId, status)
    }
  })
}

async function leaveRoom(roomId) {
  const room = rooms.get(roomId)
  if (!room) return
  stopAudio(room, 'room-removed')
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
