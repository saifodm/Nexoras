import { useEffect, useRef, useState } from 'react'
import { Music2, Play, Pause, SkipForward, Square, ListMusic, Radio, AlertCircle } from 'lucide-react'

const EMPTY_STATE = { current: null, queue: [], status: 'idle', offset: 0 }
const COMMANDS = new Set(['/play', '/pause', '/resume', '/skip', '/stop', '/queue'])

export default function VoiceMusicBot({ supabase, roomId, communityId, userId, isJoined, voiceConnected }) {
  const [musicState, setMusicState] = useState(EMPTY_STATE)
  const [command, setCommand] = useState('')
  const [error, setError] = useState('')
  const channelRef = useRef(null)

  useEffect(() => {
    if (!roomId || !isJoined || !voiceConnected || !userId) {
      setMusicState(EMPTY_STATE)
      return undefined
    }
    let cancelled = false
    const channel = supabase.channel('nexora-voice:' + roomId, {
      config: { private: true, broadcast: { self: false } }
    })
    channelRef.current = channel
    channel.on('broadcast', { event: 'music-error' }, ({ payload }) => {
      if (cancelled || payload?.room_id !== roomId || payload?.user_id !== userId) return
      setError(payload.message || 'The music source could not be played.')
    })
    channel.on('broadcast', { event: 'music-state' }, ({ payload }) => {
      if (cancelled || payload?.room_id !== roomId || !payload?.state) return
      const next = payload.state
      setMusicState({
        current: next.current || null,
        queue: Array.isArray(next.queue) ? next.queue.slice(0, 50) : [],
        status: ['playing', 'paused', 'idle'].includes(next.status) ? next.status : 'idle',
        offset: Math.max(0, Number(next.offset) || 0)
      })
      setError('')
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
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setError('Could not connect to the Nexora Music service in this voice room.')
      }
    })
    return () => {
      cancelled = true
      if (channelRef.current === channel) channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [supabase, roomId, userId, isJoined, voiceConnected])

  async function sendCommand(rawCommand) {
    const value = String(rawCommand || '').trim()
    const action = value.split(/\s+/, 1)[0].toLowerCase()
    if (!COMMANDS.has(action)) {
      setError('Commands: /play URL, /pause, /resume, /skip, /stop, /queue')
      return
    }
    if (!channelRef.current || !isJoined || !voiceConnected) {
      setError('Join this voice room before controlling its music.')
      return
    }
    if (action === '/play') {
      let url
      try { url = new URL(value.slice(action.length).trim()) } catch { setError('Use /play followed by a direct HTTPS audio-file URL.'); return }
      if (url.protocol !== 'https:' || !/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i.test(url.pathname) || /(^|\.)(youtube\.com|youtu\.be|googlevideo\.com)$/i.test(url.hostname)) {
        setError('Use a direct HTTPS MP3, M4A, AAC, OGG, WAV, FLAC or WebM URL. YouTube links are not supported.')
        return
      }
    }
    const { error: sendError } = await channelRef.current.send({
      type: 'broadcast',
      event: 'music-command',
      payload: { room_id: roomId, community_id: communityId, user_id: userId, command: value }
    })
    if (sendError) setError('Music command failed: ' + sendError.message)
    else setError('')
    setCommand('')
  }

  function runCommand(event) {
    event.preventDefault()
    sendCommand(command)
  }

  const active = Boolean(isJoined && voiceConnected)
  return <section className="nexora-music-bot">
    <div className="nexora-music-bot-heading">
      <span className="nexora-music-bot-icon"><Radio size={19}/></span>
      <div><strong>Nexora Music</strong><small>Hosted voice bot · this voice room</small></div>
      <span className={musicState.status === 'playing' ? 'nexora-music-live' : 'nexora-music-idle'}>{musicState.status === 'playing' ? 'PLAYING' : musicState.status === 'paused' ? 'PAUSED' : 'IDLE'}</span>
    </div>
    {!active ? <div className="nexora-music-connect-note">Join this voice channel to control Nexora Music.</div> : <>
      <div className="nexora-music-now-playing">
        <span className="nexora-music-art"><Music2 size={24}/></span>
        <div><small>NOW PLAYING</small><strong>{musicState.current?.title || 'Nothing is playing'}</strong><span>{musicState.current ? musicState.status === 'paused' ? 'Paused' : 'Streaming in voice' : 'Add a direct audio URL below'}</span></div>
        {musicState.current && <div className="nexora-music-controls">
          <button type="button" title="Pause" onClick={() => sendCommand('/pause')}><Pause size={17}/></button>
          <button type="button" title="Resume" onClick={() => sendCommand('/resume')}><Play size={17}/></button>
          <button type="button" title="Skip" onClick={() => sendCommand('/skip')}><SkipForward size={17}/></button>
          <button type="button" title="Stop" onClick={() => sendCommand('/stop')}><Square size={15}/></button>
        </div>}
      </div>
      <form className="nexora-music-command" onSubmit={runCommand}>
        <input value={command} onChange={event => setCommand(event.target.value)} placeholder="/play https://example.com/song.mp3" aria-label="Music command"/>
        <button type="submit" disabled={!command.trim()}>Run</button>
      </form>
      <div className="nexora-music-command-hints">/play URL · /pause · /resume · /skip · /stop · /queue</div>
      {musicState.queue.length > 0 && <div className="nexora-music-queue"><div><ListMusic size={15}/> Up next <span>{musicState.queue.length}</span></div>{musicState.queue.slice(0, 4).map((track, index) => <p key={track.url + '-' + index}>{index + 1}. {track.title}</p>)}</div>}
      {error && <div className="nexora-music-error"><AlertCircle size={14}/>{error}</div>}
    </>}
  </section>
}
