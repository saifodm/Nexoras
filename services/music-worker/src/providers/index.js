import { resolveDirectAudioTrack } from './direct-audio.js'

const providers = Object.freeze([
  Object.freeze({ id: 'direct-audio', resolve: resolveDirectAudioTrack })
])

/** Try registered source adapters and return the first normalized track. */
export function resolveMusicTrack(input) {
  let lastError
  for (const provider of providers) {
    try {
      return provider.resolve(input)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('No supported music source provider is configured.')
}

export function listMusicProviders() {
  return providers.map(({ id }) => id)
}
