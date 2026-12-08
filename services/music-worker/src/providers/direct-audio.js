const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.wav', '.flac', '.webm'])
const BLOCKED_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'music.youtube.com', 'googlevideo.com'])

function titleFromUrl(url) {
  const filename = url.pathname.split('/').filter(Boolean).pop() || 'Audio stream'
  try {
    return decodeURIComponent(filename).replace(/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i, '') || 'Audio stream'
  } catch {
    return filename.replace(/\.(mp3|m4a|aac|ogg|oga|wav|flac|webm)$/i, '') || 'Audio stream'
  }
}

/** Resolve a track through a source adapter into the worker's shared track shape. */
export function resolveDirectAudioTrack(raw) {
  let url
  try {
    url = new URL(String(raw || '').trim())
  } catch {
    throw new Error('Enter a valid direct audio-file URL.')
  }
  const hostname = url.hostname.toLowerCase()
  const blocked = BLOCKED_HOSTS.has(hostname) || hostname.endsWith('.youtube.com') || hostname.endsWith('.googlevideo.com')
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Audio sources must use HTTPS and cannot contain embedded credentials.')
  }
  if (blocked) {
    throw new Error('YouTube links cannot be relayed as voice audio. Use a licensed audio source or a direct audio-file URL.')
  }
  const extension = url.pathname.slice(url.pathname.lastIndexOf('.')).toLowerCase()
  if (!AUDIO_EXTENSIONS.has(extension)) {
    throw new Error('This source is not a supported direct audio file. Supported formats: MP3, M4A, AAC, OGG, WAV, FLAC and WebM.')
  }
  return { provider: 'direct-audio', url: url.href, title: titleFromUrl(url) }
}

export const musicProviders = Object.freeze([
  Object.freeze({ id: 'direct-audio', resolve: resolveDirectAudioTrack })
])
