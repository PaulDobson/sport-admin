-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 0070: EFC session execution layer
--
-- Introduces the operational execution hierarchy within a microcycle:
--   exercise_library   — global catalogue of reusable exercises (no tenant scope)
--   efc_sessions       — a training day within a microcycle (replaces SessionLoad + SessionSrpe)
--   efc_blocks         — category-based block within a session
--   efc_sets           — work/rest round within a block
--   efc_exercises      — task/movement within a set
--
-- Deprecates:
--   efc_session_loads  — replaced by efc_sessions + efc_blocks
--   efc_session_srpe   — replaced by efc_sessions (realMinutes + sessionRpe + srpe)
--
-- RLS: sessions are scoped by tenant_id directly.
--      blocks, sets, exercises derive access through the session chain.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. exercise_library (global — no RLS) ───────────────────────────────────

create table if not exists public.exercise_library (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null check (char_length(name) between 1 and 200),
  category    text        not null
    check (category in ('cardiovascular','condicional','coordinativo','tecnico','tactico')),
  subtype     text        not null default ''
    check (char_length(subtype) <= 100),
  description text        null
    check (description is null or char_length(description) <= 1000),
  created_at  timestamptz not null default now()
);

create index if not exists exercise_library_category_name_idx
  on public.exercise_library (category, name);

-- ─── 2. efc_sessions ─────────────────────────────────────────────────────────

create table if not exists public.efc_sessions (
  id               uuid         primary key default gen_random_uuid(),
  microcycle_id    uuid         not null
    references public.efc_microcycles(id) on delete cascade,
  tenant_id        uuid         not null,
  day_of_week      smallint     not null check (day_of_week between 1 and 7),
  date             date         not null,
  intensity_target text         not null default 'medium'
    check (intensity_target in ('low','medium','high','max')),
  planned_minutes  smallint     not null default 0
    check (planned_minutes between 0 and 480),
  real_minutes     smallint     null
    check (real_minutes is null or real_minutes between 0 and 480),
  session_rpe      numeric(4,1) null
    check (session_rpe is null or session_rpe between 1 and 10),
  -- srpe is computed: real_minutes × session_rpe; stored for query efficiency
  srpe             numeric(7,1) null
    generated always as (
      case when real_minutes is not null and session_rpe is not null
        then real_minutes * session_rpe
        else null
      end
    ) stored,
  created_at       timestamptz  not null default now(),
  updated_at       timestamptz  not null default now()
);

create index if not exists efc_sessions_microcycle_tenant_idx
  on public.efc_sessions (microcycle_id, tenant_id);

create index if not exists efc_sessions_date_tenant_idx
  on public.efc_sessions (date, tenant_id);

-- ── updated_at trigger ────────────────────────────────────────────────────────

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname  = 'efc_sessions_updated_at'
      and tgrelid = 'public.efc_sessions'::regclass
  ) then
    create trigger efc_sessions_updated_at
      before update on public.efc_sessions
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

-- ── RLS: efc_sessions ────────────────────────────────────────────────────────

alter table public.efc_sessions enable row level security;

drop policy if exists efc_sessions_select on public.efc_sessions;
create policy efc_sessions_select on public.efc_sessions for select
  using (tenant_id = any (public.current_tenant_ids()));

drop policy if exists efc_sessions_insert on public.efc_sessions;
create policy efc_sessions_insert on public.efc_sessions for insert
  with check (tenant_id = any (public.current_tenant_ids()));

drop policy if exists efc_sessions_update on public.efc_sessions;
create policy efc_sessions_update on public.efc_sessions for update
  using  (tenant_id = any (public.current_tenant_ids()))
  with check (tenant_id = any (public.current_tenant_ids()));

drop policy if exists efc_sessions_delete on public.efc_sessions;
create policy efc_sessions_delete on public.efc_sessions for delete
  using (tenant_id = any (public.current_tenant_ids()));

-- ─── 3. efc_blocks ───────────────────────────────────────────────────────────

create table if not exists public.efc_blocks (
  id              uuid         primary key default gen_random_uuid(),
  session_id      uuid         not null
    references public.efc_sessions(id) on delete cascade,
  category        text         not null
    check (category in ('cardiovascular','condicional','coordinativo','tecnico','tactico')),
  efc_phase_focus text         not null check (efc_phase_focus in ('E','F','C')),
  "order"         smallint     not null check ("order" >= 1),
  minutes_block   numeric(6,1) not null default 0
    check (minutes_block >= 0),
  created_at      timestamptz  not null default now(),
  updated_at      timestamptz  not null default now()
);

create index if not exists efc_blocks_session_order_idx
  on public.efc_blocks (session_id, "order");

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname  = 'efc_blocks_updated_at'
      and tgrelid = 'public.efc_blocks'::regclass
  ) then
    create trigger efc_blocks_updated_at
      before update on public.efc_blocks
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

-- ── RLS: efc_blocks — derived through session's tenant_id ────────────────────

alter table public.efc_blocks enable row level security;

drop policy if exists efc_blocks_select on public.efc_blocks;
create policy efc_blocks_select on public.efc_blocks for select
  using (
    exists (
      select 1 from public.efc_sessions s
      where s.id = efc_blocks.session_id
        and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_blocks_insert on public.efc_blocks;
create policy efc_blocks_insert on public.efc_blocks for insert
  with check (
    exists (
      select 1 from public.efc_sessions s
      where s.id = efc_blocks.session_id
        and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_blocks_update on public.efc_blocks;
create policy efc_blocks_update on public.efc_blocks for update
  using (
    exists (
      select 1 from public.efc_sessions s
      where s.id = efc_blocks.session_id
        and s.tenant_id = any (public.current_tenant_ids())
    )
  )
  with check (
    exists (
      select 1 from public.efc_sessions s
      where s.id = efc_blocks.session_id
        and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_blocks_delete on public.efc_blocks;
create policy efc_blocks_delete on public.efc_blocks for delete
  using (
    exists (
      select 1 from public.efc_sessions s
      where s.id = efc_blocks.session_id
        and s.tenant_id = any (public.current_tenant_ids())
    )
  );

-- ─── 4. efc_sets ─────────────────────────────────────────────────────────────

create table if not exists public.efc_sets (
  id           uuid         primary key default gen_random_uuid(),
  block_id     uuid         not null
    references public.efc_blocks(id) on delete cascade,
  set_number   smallint     not null check (set_number >= 1),
  work_seconds integer      null check (work_seconds is null or work_seconds between 1 and 7200),
  rest_seconds integer      null check (rest_seconds is null or rest_seconds between 0 and 7200),
  rir_target   numeric(4,1) null check (rir_target is null or rir_target between 0 and 10),
  rpe_real     numeric(4,1) null check (rpe_real is null or rpe_real between 1 and 10),
  created_at   timestamptz  not null default now(),
  updated_at   timestamptz  not null default now()
);

create index if not exists efc_sets_block_idx on public.efc_sets (block_id, set_number);

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname  = 'efc_sets_updated_at'
      and tgrelid = 'public.efc_sets'::regclass
  ) then
    create trigger efc_sets_updated_at
      before update on public.efc_sets
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

-- ── RLS: efc_sets — derived through block → session ──────────────────────────

alter table public.efc_sets enable row level security;

drop policy if exists efc_sets_select on public.efc_sets;
create policy efc_sets_select on public.efc_sets for select
  using (
    exists (
      select 1
        from public.efc_blocks b
        join public.efc_sessions s on s.id = b.session_id
       where b.id = efc_sets.block_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_sets_insert on public.efc_sets;
create policy efc_sets_insert on public.efc_sets for insert
  with check (
    exists (
      select 1
        from public.efc_blocks b
        join public.efc_sessions s on s.id = b.session_id
       where b.id = efc_sets.block_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_sets_update on public.efc_sets;
create policy efc_sets_update on public.efc_sets for update
  using (
    exists (
      select 1
        from public.efc_blocks b
        join public.efc_sessions s on s.id = b.session_id
       where b.id = efc_sets.block_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  )
  with check (
    exists (
      select 1
        from public.efc_blocks b
        join public.efc_sessions s on s.id = b.session_id
       where b.id = efc_sets.block_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_sets_delete on public.efc_sets;
create policy efc_sets_delete on public.efc_sets for delete
  using (
    exists (
      select 1
        from public.efc_blocks b
        join public.efc_sessions s on s.id = b.session_id
       where b.id = efc_sets.block_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

-- ─── 5. efc_exercises ────────────────────────────────────────────────────────

create table if not exists public.efc_exercises (
  id                   uuid         primary key default gen_random_uuid(),
  set_id               uuid         not null
    references public.efc_sets(id) on delete cascade,
  exercise_library_id  uuid         null
    references public.exercise_library(id) on delete set null,
  name                 text         not null check (char_length(name) between 1 and 200),
  subtype              text         not null default ''
    check (char_length(subtype) <= 100),
  reps                 smallint     null check (reps is null or reps between 1 and 999),
  load_kg              numeric(6,2) null check (load_kg is null or load_kg between 0 and 999),
  percentage_1rm       numeric(5,2) null check (percentage_1rm is null or percentage_1rm between 1 and 100),
  cognitive_complexity text         not null default 'low'
    check (cognitive_complexity in ('low','medium','high')),
  with_opponent        boolean      not null default false,
  completed            boolean      not null default false,
  created_at           timestamptz  not null default now(),
  updated_at           timestamptz  not null default now()
);

create index if not exists efc_exercises_set_idx on public.efc_exercises (set_id);
create index if not exists efc_exercises_library_idx on public.efc_exercises (exercise_library_id)
  where exercise_library_id is not null;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname  = 'efc_exercises_updated_at'
      and tgrelid = 'public.efc_exercises'::regclass
  ) then
    create trigger efc_exercises_updated_at
      before update on public.efc_exercises
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

-- ── RLS: efc_exercises — derived through set → block → session ───────────────

alter table public.efc_exercises enable row level security;

drop policy if exists efc_exercises_select on public.efc_exercises;
create policy efc_exercises_select on public.efc_exercises for select
  using (
    exists (
      select 1
        from public.efc_sets st
        join public.efc_blocks b  on b.id  = st.block_id
        join public.efc_sessions s on s.id = b.session_id
       where st.id = efc_exercises.set_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_exercises_insert on public.efc_exercises;
create policy efc_exercises_insert on public.efc_exercises for insert
  with check (
    exists (
      select 1
        from public.efc_sets st
        join public.efc_blocks b  on b.id  = st.block_id
        join public.efc_sessions s on s.id = b.session_id
       where st.id = efc_exercises.set_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_exercises_update on public.efc_exercises;
create policy efc_exercises_update on public.efc_exercises for update
  using (
    exists (
      select 1
        from public.efc_sets st
        join public.efc_blocks b  on b.id  = st.block_id
        join public.efc_sessions s on s.id = b.session_id
       where st.id = efc_exercises.set_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  )
  with check (
    exists (
      select 1
        from public.efc_sets st
        join public.efc_blocks b  on b.id  = st.block_id
        join public.efc_sessions s on s.id = b.session_id
       where st.id = efc_exercises.set_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_exercises_delete on public.efc_exercises;
create policy efc_exercises_delete on public.efc_exercises for delete
  using (
    exists (
      select 1
        from public.efc_sets st
        join public.efc_blocks b  on b.id  = st.block_id
        join public.efc_sessions s on s.id = b.session_id
       where st.id = efc_exercises.set_id
         and s.tenant_id = any (public.current_tenant_ids())
    )
  );

-- ─── 6. Deprecate efc_session_loads and efc_session_srpe ─────────────────────
--
-- Drop CASCADE removes dependent policies and indexes automatically.

drop table if exists public.efc_session_srpe  cascade;
drop table if exists public.efc_session_loads cascade;
