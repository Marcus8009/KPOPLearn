# KPOPLearn Aesthetic & Graphic Upgrade Pack

## 1. Copy Files Into Your Repo (`C:\Users\hp\Documents\GenAI\KPOPLearn`)
1. Copy `public/images/*` into `public\images\` (6 custom illustrations: 3 theme-matched widescreen banners + 3 square emblems/badges).
2. Replace `index.html`, `src/main.tsx`, `src/index.css`, and `src/App.tsx` with the files in this zip.

## 2. Optional: Seed 3 Warm Check-Ins in Supabase SQL Editor
Run `seed_study_room.sql` in Supabase **SQL Editor** so visitors immediately see an active Live Study Room.

## 3. Rebuild & Redeploy to Cloudflare Pages
```bat
npm run build
npx wrangler pages deploy dist --project-name=kpoplearn-arirang
```
