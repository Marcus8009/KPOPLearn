-- Run in Supabase SQL Editor
create extension if not exists vector;

create table if not exists public.rapid_rounds (
  id text primary key,
  album text not null default 'ARIRANG',
  artist text not null default 'BTS',
  round_number int not null,
  title text not null,
  created_at timestamptz default now()
);

create table if not exists public.flashcards (
  id text primary key,
  round_id text not null references public.rapid_rounds(id) on delete cascade,
  round_number int not null,
  position int not null,
  target_word text not null,
  romanization text not null,
  english_meaning text not null,
  korean_sentence text not null,
  sentence_romanization text not null,
  english_translation text not null,
  audio_ko_url text,
  audio_en_url text,
  embedding vector(1536),
  created_at timestamptz default now()
);

create table if not exists public.user_card_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null references public.flashcards(id) on delete cascade,
  mastered boolean not null default false,
  review_count int not null default 0,
  updated_at timestamptz default now(),
  primary key (user_id, card_id)
);

create table if not exists public.study_room_events (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null default 'ARMY Learner',
  event_type text not null,
  round_number int,
  message text not null,
  created_at timestamptz default now()
);

create or replace function public.match_flashcards(
  query_embedding vector(1536),
  match_threshold float default 0.2,
  match_count int default 5
)
returns table (
  id text,
  round_number int,
  target_word text,
  romanization text,
  english_meaning text,
  korean_sentence text,
  sentence_romanization text,
  english_translation text,
  audio_ko_url text,
  audio_en_url text,
  similarity float
)
language sql stable
as $$
  select
    f.id, f.round_number, f.target_word, f.romanization, f.english_meaning,
    f.korean_sentence, f.sentence_romanization, f.english_translation,
    f.audio_ko_url, f.audio_en_url,
    1 - (f.embedding <=> query_embedding) as similarity
  from public.flashcards f
  where f.embedding is not null
    and 1 - (f.embedding <=> query_embedding) > match_threshold
  order by f.embedding <=> query_embedding
  limit match_count;
$$;

alter table public.rapid_rounds enable row level security;
alter table public.flashcards enable row level security;
alter table public.user_card_progress enable row level security;
alter table public.study_room_events enable row level security;

create policy "Public read rounds" on public.rapid_rounds for select using (true);
create policy "Public read flashcards" on public.flashcards for select using (true);
create policy "Users manage own progress" on public.user_card_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Read room events" on public.study_room_events for select using (true);
create policy "Insert own room events" on public.study_room_events
  for insert with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('kpop-audio', 'kpop-audio', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('user-recordings', 'user-recordings', false)
on conflict (id) do nothing;

create policy "Upload kpop audio" on storage.objects
  for insert to authenticated with check (bucket_id = 'kpop-audio');

create policy "Users manage own voice clips" on storage.objects
  for all to authenticated
  using (bucket_id = 'user-recordings' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'user-recordings' and (storage.foldername(name))[1] = auth.uid()::text);
