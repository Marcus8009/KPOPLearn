-- Optional: Run in Supabase SQL Editor so the Live Study Room looks active immediately when voters open your app
insert into public.study_room_events (display_name, event_type, round_number, message)
values
  ('JiminFan_SG', 'round_progress', 1, 'Practicing Round 1 · "마음" (heart / mind / feeling)'),
  ('SeoulLearner', 'round_progress', 2, 'Completed Round 2 · "고민하다" (to worry / think over)'),
  ('ARMY_Builder', 'round_progress', 4, 'Shadowing pronunciation on Round 4 · "말하다" (to speak / say)');
