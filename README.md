# Nexora Desktop v0.3 — Online Edition

## Requirements
- Windows 10/11
- Node.js LTS (includes npm)
- A Supabase account and project

## 1. Configure Supabase
1. Create a project at https://supabase.com.
2. Open the project dashboard and go to **SQL Editor**.
3. Open `supabase/schema.sql` from this project, copy all of it, paste it into SQL Editor, and run it.
4. Go to **Project Settings > API** (or API Keys).
5. Copy the Project URL and the anon/public key. Do not use the service-role key.

## 2. Add the project keys
1. In the Nexora folder, copy `.env.example` and name the copy `.env`.
2. Open `.env` and replace the example values with your Supabase Project URL and anon/public key.
3. Save the file.

Example:
```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

## 3. Run Nexora
Open a terminal in the Nexora folder and run:

```
npm install
npm run dev
```

Create an account in Nexora. If Supabase email confirmation is enabled, confirm your email before signing in.

## 4. Build a Windows installer
After the app works locally:

```
npm run dist
```

The installer will be created in `release/`.

## What's new in v0.3
- Supabase email/password sign-up and sign-in
- Persistent authenticated sessions
- Shared channel list from PostgreSQL
- Realtime message inserts
- Message history loaded from the database
- Create shared text channels
- Row Level Security policies for the starter tables

## Important limitations
This is the first online MVP, not a finished Discord replacement. The SQL creates one shared starter lobby: it does not yet implement separate servers, private channels, server membership, roles, moderation, DMs, voice/video, file uploads, or message editing/deletion. The sample member panel is not a live member list.

The Supabase anon/public key is designed to be used in client apps with Row Level Security enabled. Never place the Supabase service-role key in `.env` or ship it in the desktop app. Review the policies and add server/channel membership rules before opening this service to the public.
