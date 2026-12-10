# KPOPLearn — BTS ARIRANG Korean Rapid Rounds

Copyright-safe, K-pop–driven Korean vocabulary learning app built with **TypeScript + React + Vite + Supabase**, plus a Python launcher & TTS batch audio generator (`app.py`) for `C:\Users\hp\Documents\GenAI\KPOPLearn\app.py`.

## Quick Start (Web App)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase credentials (optional — app runs offline with browser speech/text fallback if omitted):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
3. Run locally:
   ```bash
   npm run dev
   ```
4. Build for deployment (Vercel / Netlify / Cloudflare Pages / Render):
   ```bash
   npm run build
   ```

## Quick Start (`app.py` in `C:\Users\hp\Documents\GenAI\KPOPLearn\app.py`)

`app.py` serves two purposes:
- **Local Web Server & Curriculum Viewer:** Runs a zero-dependency local HTTP server (`python app.py serve`) serving the prebuilt standalone web app immediately in your browser at `http://localhost:8000`.
- **Batch TTS Audio Generator & Uploader:** Uses your OpenAI API key (`python app.py generate-audio`) to generate MP3 files for all 35 BTS *ARIRANG* micro-sentences and optionally upload them directly to your Supabase Storage bucket (`kpop-audio`).

## Supabase Setup

Run `supabase/schema.sql` in your Supabase SQL Editor to create:
- `rapid_rounds` & `flashcards` tables (with `pgvector` embedding column & `match_flashcards` semantic search RPC)
- `user_card_progress` & `study_room_events` tables with Row Level Security (RLS)
- `kpop-audio` (public) & `user-recordings` (private per-user RLS) Storage buckets
