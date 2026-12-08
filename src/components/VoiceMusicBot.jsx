import { useCallback, useEffect, useRef, useState } from 'react'
import { Music2, Play, Pause, SkipForward, Square, ListMusic, Radio, AlertCircle } from 'lucide-react'

const EMPTY_STATE = { current: null, queue: [], status: 'idle', offset: 0 }

function getTrackTitle(url) {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || 'Audio stream')
    return name.replace(/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i, '').replace(/[-_]+/g, ' ') || 'Audio stream'
  } catch {
    return 'Audio stream'
  }
}

function getPlaybackOffset(state) {
  if (state.status !== 'playing' || !state.current?.startedAt) return Math.max(0, Number(state.offset) || 0)
  return Math.max(0, (Date.now() - state.current.startedAt) / 1000)
}

export default function VoiceMusicBot({ supabase, roomId, userId, isJoined, voiceConnected, deafened = false }) {
  const [musicState, setMusicState] = useState(EMPTY_STATE)
  const [command, setCommand] = useState('')
  const [error, setError] = useState('')
  const [audioEnabled, setAudioEnabled] = useState(false)
  const audioRef = useRef(null)
  const channelRef = useRef(null)
  const stateRef = useRef(EMPTY_STATE)
  const enabledRef = useRef(false)

  const applyState = useCallback((next) => {
    const safe = {
      current: next?.current || null,
      queue: Array.isArray(next?.queue) ? next.queue.slice(0, 50) : [],
      status: ['playing', 'paused', 'idle'].includes(next?.status) ? next.status : 'idle',
      offset: Math.max(0, Number(next?.offset) || 0)
    }
    stateRef.current = safe
    setMusicState(safe)
    const audio = audioRef.current
    if (!audio) return
    if (!safe.current) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      return
    }
    const offset = getPlaybackOffset(safe)
    if (audio.src !== safe.current.url) audio.src = safe.current.url
    try { audio.currentTime = offset } catch {}
    if (safe.status === 'playing' && enabledRef.current) {
      audio.play().then(() => setError('')).catch(() => setError('Audio is ready. Click Enable audio to allow playback on this device.'))
    } else {
      audio.pause()
    }
  }, [])

  const publishState = useCallback(async (next) => {
    applyState(next)
    const channel = channelRef.current
    if (channel) {
      const { error: sendError } = await channel.send({
        type: 'broadcast',
        event: 'music-state',
        payload: { room_id: roomId, user_id: userId, state: next }
      })
      if (sendError) setError(`Could not sync music controls: ${sendError.message}`)
    }
  }, [applyState, roomId, userId])

  useEffect(() => {
    if (!roomId || !isJoined || !voiceConnected || !userId) return undefined
    let cancelled = false
    const channel = supabase.channel(`nexora-voice:${roomId}`, {
      config: { private: true, broadcast: { self: false } }
    })
    channelRef.current = channel
    channel.on('broadcast', { event: 'music-state' }, ({ payload }) => {
      if (cancelled || payload?.room_id !== roomId || payload?.user_id === userId || !payload?.state) return
      applyState(payload.state)
    })
    channel.on('broadcast', { event: 'music-sync-request' }, ({ payload }) => {
      if (cancelled || payload?.room_id !== roomId || payload?.user_id === userId) return
      channel.send({
        type: 'broadcast',
        event: 'music-state',
        payload: { room_id: roomId, user_id: userId, state: stateRef.current }
      }).catch(() => {})
    })
    channel.subscribe(status => {
      if (cancelled) return
      if (status === 'SUBSCRIBED') {
        channel.send({
          type: 'broadcast',
          event: 'music-sync-request',
          payload: { room_id: roomId, user_id: userId }
        }).catch(() => {})
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setError('Music sync could not connect to this voice room.')
    })
    return () => {
      cancelled = true
      if (channelRef.current === channel) channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [supabase, roomId, userId, isJoined, voiceConnected, applyState])

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audio.volume = 0.72
    audioRef.current = audio
    const handleMetadata = () => {
      const current = stateRef.current
      if (current.current) {
        try { audio.currentTime = getPlaybackOffset(current) } catch {}
      }
    }
    const handleAudioError = () => setError('This URL did not provide a playable audio stream. Use a direct audio file or stream URL.')
    const handleEnded = () => {
      const current = stateRef.current
      if (!current.queue.length) {
        publishState({ ...EMPTY_STATE })
        return
      }
      const [nextTrack, ...remaining] = current.queue
      publishState({
        current: { ...nextTrack, startedAt: Date.now() },
        queue: remaining,
        status: 'playing',
        offset: 0
      })
    }
    audio.addEventListener('loadedmetadata', handleMetadata)
    audio.addEventListener('error', handleAudioError)
    audio.addEventListener('ended', handleEnded)
    return () => {
      audio.pause()
      audio.removeEventListener('loadedmetadata', handleMetadata)
      audio.removeEventListener('error', handleAudioError)
      audio.removeEventListener('ended', handleEnded)
      audio.removeAttribute('src')
      audio.load()
      audioRef.current = null
    }
  }, [publishState])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.muted = Boolean(deafened)
    if (!isJoined || !voiceConnected) audio.pause()
    else if (stateRef.current.status === 'playing' && enabledRef.current) audio.play().catch(() => {})
  }, [deafened, isJoined, voiceConnected])

  const enableAudio = async () => {
    enabledRef.current = true
    setAudioEnabled(true)
    const audio = audioRef.current
    if (audio && stateRef.current.status === 'playing') {
      try { await audio.play(); setError('') }
      catch { setError('This audio source could not be played. Check the URL and audio format.') }
    }
  }

  const runCommand = async (event) => {
    event.preventDefault()
    const value = command.trim()
    if (!value) return
    if (!isJoined || !voiceConnected) {
      setError('Join this voice channel first. The music player cannot start outside your voice room.')
      return
    }
    const [rawAction, ...args] = value.split(/\s+/)
    const action = rawAction.toLowerCase()
    const current = stateRef.current
    setError('')

    if (action === '/play') {
      const rawUrl = args.join(' ').trim()
      let url
      try { url = new URL(rawUrl) } catch { setError('Use /play followed by a direct HTTPS audio URL.'); return }
      if (url.protocol !== 'https:' || /(^|\.)(youtube\.com|youtu\.be)$/i.test(url.hostname) || !/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i.test(url.pathname)) {
        setError('Use a direct HTTPS audio file URL (MP3, M4A, AAC, OGG, WAV, FLAC or WebM). YouTube and regular webpage links are not supported.')
        return
      }
      const track = { url: url.href, title: getTrackTitle(url.href) }
      if (!current.current || current.status === 'idle') {
        await publishState({ current: { ...track, startedAt: Date.now() }, queue: current.queue, status: 'playing', offset: 0 })
      } else {
        await publishState({ ...current, queue: [...current.queue, track] })
      }
    } else if (action === '/pause') {
      if (current.current && current.status === 'playing') await publishState({ ...current, status: 'paused', offset: getPlaybackOffset(current) })
    } else if (action === '/resume') {
      if (current.current && current.status !== 'playing') await publishState({ ...current, status: 'playing', current: { ...current.current, startedAt: Date.now() - current.offset * 1000 } })
    } else if (action === '/skip') {
      if (current.queue.length) {
        const [nextTrack, ...remaining] = current.queue
        await publishState({ current: { ...nextTrack, startedAt: Date.now() }, queue: remaining, status: 'playing', offset: 0 })
      } else await publishState({ ...EMPTY_STATE })
    } else if (action === '/stop') {
      await publishState({ ...EMPTY_STATE })
    } else if (action === '/queue') {
      setError(current.current ? `Now playing: ${current.current.title} · ${current.queue.length} queued` : 'The music queue is empty.')
    } else {
      setError('Commands: /play URL, /pause, /resume, /skip, /stop, /queue')
    }
    setCommand('')
  }

  const active = Boolean(isJoined && voiceConnected)
  return <section className="nexora-music-bot">
    <div className="nexora-music-bot-heading">
      <span className="nexora-music-bot-icon"><Radio size={19}/></span>
      <div><strong>Nexora Music</strong><small>Shared audio · this voice room</small></div>
      <span className={musicState.status === 'playing' ? 'nexora-music-live' : 'nexora-music-idle'}>{musicState.status === 'playing' ? 'PLAYING' : 'IDLE'}</span>
    </div>
    {!active ? <div className="nexora-music-connect-note">Join this voice channel first to use its music player.</div> : <>
      <div className="nexora-music-now-playing">
        <span className="nexora-music-art"><Music2 size={24}/></span>
        <div><small>NOW PLAYING</small><strong>{musicState.current?.title || 'Nothing is playing'}</strong><span>{musicState.current ? musicState.status === 'paused' ? 'Paused' : 'Audio stream' : 'Add a direct audio URL below'}</span></div>
        {musicState.current && <div className="nexora-music-controls">
          <button type="button" title={musicState.status === 'playing' ? 'Pause' : 'Resume'} onClick={() => {
            const current = stateRef.current
            if (current.status === 'playing') publishState({ ...current, status: 'paused', offset: getPlaybackOffset(current) })
            else publishState({ ...current, status: 'playing', current: { ...current.current, startedAt: Date.now() - current.offset * 1000 } })
          }}>{musicState.status === 'playing' ? <Pause size={17}/> : <Play size={17}/>}</button>
          <button type="button" title="Skip" onClick={() => {
            const current = stateRef.current
            if (current.queue.length) {
              const [nextTrack, ...remaining] = current.queue
              publishState({ current: { ...nextTrack, startedAt: Date.now() }, queue: remaining, status: 'playing', offset: 0 })
            } else publishState({ ...EMPTY_STATE })
          }}><SkipForward size={17}/></button>
          <button type="button" title="Stop" onClick={() => publishState({ ...EMPTY_STATE })}><Square size={15}/></button>
        </div>}
      </div>
      {!audioEnabled && <button type="button" className="nexora-music-enable" onClick={enableAudio}>Enable audio on this device</button>}
      <form className="nexora-music-command" onSubmit={runCommand}>
        <input value={command} onChange={event => setCommand(event.target.value)} placeholder="/play https://example.com/song.mp3" aria-label="Music command"/>
        <button type="submit" disabled={!command.trim()}>Run</button>
      </form>
      <div className="nexora-music-command-hints">/play URL · /pause · /resume · /skip · /stop · /queue</div>
      {musicState.queue.length > 0 && <div className="nexora-music-queue"><div><ListMusic size={15}/> Up next <span>{musicState.queue.length}</span></div>{musicState.queue.slice(0, 4).map((track, index) => <p key={`${track.url}-${index}`}>{index + 1}. {track.title}</p>)}</div>}
      {error && <div className="nexora-music-error"><AlertCircle size={14}/>{error}</div>}
    </>}
  </section>
}
