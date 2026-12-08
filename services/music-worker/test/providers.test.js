import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveDirectAudioTrack } from '../src/providers/direct-audio.js'
import { listMusicProviders, resolveMusicTrack } from '../src/providers/index.js'

test('resolves supported HTTPS audio into a normalized track', () => {
  assert.deepEqual(resolveDirectAudioTrack('https://cdn.example/music/my%20song.mp3'), {
    provider: 'direct-audio',
    url: 'https://cdn.example/music/my%20song.mp3',
    title: 'my song'
  })
})

test('rejects non-HTTPS and credential-bearing URLs', () => {
  assert.throws(() => resolveDirectAudioTrack('http://cdn.example/song.mp3'), /HTTPS/)
  assert.throws(() => resolveDirectAudioTrack('https://user:pass@cdn.example/song.mp3'), /credentials/)
})

test('rejects YouTube and Google video hosts', () => {
  for (const url of ['https://youtube.com/watch?v=abc', 'https://youtu.be/abc', 'https://music.youtube.com/watch?v=abc', 'https://r1.googlevideo.com/audio.mp3']) {
    assert.throws(() => resolveDirectAudioTrack(url), /YouTube links cannot be relayed/)
  }
})

test('rejects webpages and unsupported extensions', () => {
  assert.throws(() => resolveDirectAudioTrack('https://example.com/watch/song'), /not a supported direct audio file/)
  assert.throws(() => resolveDirectAudioTrack('https://example.com/song.exe'), /not a supported direct audio file/)
})

test('provider registry exposes the direct audio adapter and resolves through it', () => {
  assert.deepEqual(listMusicProviders(), ['direct-audio'])
  assert.equal(resolveMusicTrack('https://cdn.example/track.ogg').provider, 'direct-audio')
})
