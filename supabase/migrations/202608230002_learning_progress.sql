alter table public.profiles
  add column if not exists tutorial_completed_at timestamptz,
  add column if not exists practice_completed_at timestamptz,
  add column if not exists scoring_basics_completed_at timestamptz;

comment on column public.profiles.tutorial_completed_at is 'First completion of the beginner Mahjong tutorial.';
comment on column public.profiles.practice_completed_at is 'First human Mahjong win in Practice mode.';
comment on column public.profiles.scoring_basics_completed_at is 'First viewing of the final MCR Scoring Basics page.';
