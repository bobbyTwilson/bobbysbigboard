create table public.bbb_college_season_stats (
 player_key text not null references public.players(player_key) on delete cascade,
 season smallint not null check (season between 2000 and 2100),
 school_key text not null,
 school_name text not null,
 level text not null default 'FBS' check (level in ('FBS','FCS','D2','JUCO','other')),
 category text not null check (category in ('passing','rushing','receiving','fumbles','kickReturns','puntReturns','general')),
 stats jsonb not null check (jsonb_typeof(stats)='object' and stats <> '{}'::jsonb),
 source_name text not null,
 source_url text not null check (source_url like 'https://%'),
 source_athlete_id text,
 verified_on date not null,
 primary key (player_key,season,school_key,category)
);
alter table public.bbb_college_season_stats enable row level security;
revoke all on public.bbb_college_season_stats from public,anon,authenticated;
grant select on public.bbb_college_season_stats to anon,authenticated;
grant all on public.bbb_college_season_stats to service_role;
create policy college_season_stats_read on public.bbb_college_season_stats for select to anon,authenticated using (true);
