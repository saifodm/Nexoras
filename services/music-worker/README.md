# Nexora Music Worker

This is the server-side voice participant for Nexora Music. It connects to installed communities' voice/stage channels, appears in room presence as **Nexora Music**, negotiates WebRTC with desktop clients, and streams supported direct audio URLs through FFmpeg.

## Required environment variables

- \`SUPABASE_URL\`: Supabase project URL.
- \`SUPABASE_SERVICE_ROLE_KEY\`: service-role key. Keep this secret in Railway variables only; never put it in Nexora Desktop or Vite environment variables.
- \`NEXORA_MUSIC_BOT_ID\` (optional): stable UUID used as the bot's voice-presence identity. Defaults to \`00000000-0000-4000-8000-000000000001\`.
- \`NEXORA_MUSIC_BOT_NAME\` (optional): display name. Defaults to \`Nexora Music\`.
- \`RECONCILE_MS\` (optional): voice-room discovery interval; defaults to 30000.

## Deploy

Create a Railway service from this repository and set its **Root Directory** to \`services/music-worker\`. Railway detects the Node project and runs \`npm start\`. Add the environment variables above. Use a continuously running service, not a serverless function.

## Supported commands

Send these in a text channel while you are connected to a voice room in the same community:

- \`/play https://host.example/track.mp3\`
- \`/pause\`
- \`/resume\`
- \`/skip\`
- \`/stop\`
- \`/queue\`

The first provider adapter accepts HTTPS direct audio file URLs ending in MP3, M4A, AAC, OGG, WAV, FLAC, or WebM. Providers normalize tracks into a shared shape (`provider`, `url`, `title`), allowing separately licensed catalogues to be added later without changing queue and voice transport logic. YouTube/watch-page URLs are deliberately rejected; this worker does not download or extract media from YouTube. Run `npm test` to validate URL handling.

## Important deployment notes

- The worker uses the Supabase service-role key and must be deployed only as a private server process.
- Nexora's voice transport currently advertises public STUN servers. Some restrictive NAT/firewall combinations may require a TURN service; if a connection cannot establish, configure TURN support in both the desktop client and this worker.
- The worker has not been validated against the production Supabase project's Realtime private-channel policies or Railway's runtime yet. Test in a private community before general use.
