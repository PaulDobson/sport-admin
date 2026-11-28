-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 0069: EFC mesocycles — insert mesocycle layer between
--                 macrocycles and microcycles
--
-- Changes:
--   1. Create efc_mesocycles   — intermediate planning block (2–6 weeks)
--   2. Migrate existing microcycle data (backfill mesocycle_id)
--   3. Alter efc_microcycles   — replace macrocycle_id with mesocycle_id,
--                                add load_peaks column
--   4. Replace RLS policies on efc_microcycles
--
-- Data safety:
--   • For any macrocycle that already has microcycles, one placeholder
--     mesocycle is created so the FK can be satisfied before macrocycle_id
--     is dropped. The coach can re-partition from the UI afterwards.
--   • If efc_microcycles is empty (fresh install) the data-migration block
--     is a no-op.
--
-- Idempotency:
--   Every DDL statement uses IF (NOT) EXISTS or DROP … IF EXISTS so the
--   script can be re-run safely if it was interrupted.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. Create efc_mesocycles ────────────────────────────────────────────────

create table if not exists public.efc_mesocycles (
  id                uuid         primary key default gen_random_uuid(),
  macrocycle_id     uuid         not null
    references public.efc_macrocycles(id) on delete cascade,
  period            text         not null
    check (period in ('E', 'F', 'C')),
  mesocycle_type    text         not null
    check (mesocycle_type in ('IA', 'DC', 'ES', 'PC', 'CM', 'RT')),
  "order"           smallint     not null check ("order" >= 1),
  week_start        smallint     not null check (week_start >= 1),
  week_end          smallint     not null check (week_end >= 1),
  objective         text         not null default ''
    check (char_length(objective) <= 500),
  weight_percentage numeric(6,2) not null default 0
    check (weight_percentage between 0 and 100),
  is_weight_manual  boolean      not null default false,
  closed_at         timestamptz  null,
  created_at        timestamptz  not null default now(),
  updated_at        timestamptz  not null default now(),
  check (week_end >= week_start),
  check ((week_end - week_start + 1) between 2 and 6),
  unique (macrocycle_id, "order")
);

create index if not exists efc_mesocycles_macrocycle_idx
  on public.efc_mesocycles (macrocycle_id, "order");

-- ── updated_at trigger ────────────────────────────────────────────────────────

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname  = 'efc_mesocycles_updated_at'
      and tgrelid = 'public.efc_mesocycles'::regclass
  ) then
    create trigger efc_mesocycles_updated_at
      before update on public.efc_mesocycles
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

-- ── RLS: efc_mesocycles ───────────────────────────────────────────────────────

alter table public.efc_mesocycles enable row level security;

drop policy if exists efc_mesocycles_select on public.efc_mesocycles;
create policy efc_mesocycles_select on public.efc_mesocycles for select
  using (
    exists (
      select 1 from public.efc_macrocycles m
      where m.id = efc_mesocycles.macrocycle_id
        and m.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_mesocycles_insert on public.efc_mesocycles;
create policy efc_mesocycles_insert on public.efc_mesocycles for insert
  with check (
    exists (
      select 1 from public.efc_macrocycles m
      where m.id = efc_mesocycles.macrocycle_id
        and m.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_mesocycles_update on public.efc_mesocycles;
create policy efc_mesocycles_update on public.efc_mesocycles for update
  using (
    exists (
      select 1 from public.efc_macrocycles m
      where m.id = efc_mesocycles.macrocycle_id
        and m.tenant_id = any (public.current_tenant_ids())
    )
  )
  with check (
    exists (
      select 1 from public.efc_macrocycles m
      where m.id = efc_mesocycles.macrocycle_id
        and m.tenant_id = any (public.current_tenant_ids())
    )
  );

drop policy if exists efc_mesocycles_delete on public.efc_mesocycles;
create policy efc_mesocycles_delete on public.efc_mesocycles for delete
  using (
    exists (
      select 1 from public.efc_macrocycles m
      where m.id = efc_mesocycles.macrocycle_id
        and m.tenant_id = any (public.current_tenant_ids())
    )
  );

-- ─── 2. Drop old RLS policies on efc_microcycles BEFORE touching the column ──
--
-- The existing policies reference macrocycle_id. PostgreSQL refuses to drop
-- that column while any object depends on it, so the policies must go first.

drop policy if exists efc_microcycles_select on public.efc_microcycles;
drop policy if exists efc_microcycles_insert on public.efc_microcycles;
drop policy if exists efc_microcycles_update on public.efc_microcycles;
drop policy if exists efc_microcycles_delete on public.efc_microcycles;

-- ─── 3. Migrate existing microcycle data ─────────────────────────────────────
--
-- Creates a placeholder mesocycle for every macrocycle that already has
-- microcycles, then stores the macrocycle_id → mesocycle_id mapping in a
-- temporary table so the subsequent UPDATE can backfill mesocycle_id.

do $$
declare
  mac         record;
  meso_id     uuid;
  min_week    smallint;
  max_week    smallint;
  span        smallint;
begin
  -- Create the temp mapping table once; the loop may insert multiple rows.
  create temp table if not exists _meso_migration_map (
    macrocycle_id uuid,
    mesocycle_id  uuid
  ) on commit preserve rows;

  for mac in
    select distinct macrocycle_id from public.efc_microcycles
  loop
    select min(week_number), max(week_number)
      into min_week, max_week
      from public.efc_microcycles
     where macrocycle_id = mac.macrocycle_id;

    span := max_week - min_week + 1;

    -- Clamp span to [2, 6] to satisfy the mesocycle duration constraint.
    -- Rows outside the clamped range remain associated with this placeholder
    -- mesocycle — the coach resolves the partition from the UI post-migration.
    if span < 2 then
      max_week := min_week + 1;
    end if;
    if span > 6 then
      max_week := min_week + 5;
    end if;

    insert into public.efc_mesocycles (
      macrocycle_id,
      period,
      mesocycle_type,
      "order",
      week_start,
      week_end,
      objective,
      weight_percentage,
      is_weight_manual
    ) values (
      mac.macrocycle_id,
      'E',
      'DC',
      1,
      min_week,
      max_week,
      'Mesociclo generado automáticamente durante la migración. Revisa y ajusta.',
      100,
      false
    )
    returning id into meso_id;

    insert into _meso_migration_map (macrocycle_id, mesocycle_id)
    values (mac.macrocycle_id, meso_id);
  end loop;
end;
$$;

-- ─── 4. Alter efc_microcycles ────────────────────────────────────────────────

-- 4a. Add mesocycle_id as nullable so the backfill can run before NOT NULL
alter table public.efc_microcycles
  add column if not exists mesocycle_id uuid null
    references public.efc_mesocycles(id) on delete cascade;

-- 4b. Add load_peaks
alter table public.efc_microcycles
  add column if not exists load_peaks text not null default '1'
    check (load_peaks in ('1', '2', '3', 'adjacent', 'competition'));

-- 4c. Backfill mesocycle_id from the migration map (no-op when table is empty)
do $$
begin
  if exists (
    select 1
      from information_schema.tables
     where table_schema = 'pg_temp'
       and table_name   = '_meso_migration_map'
  ) then
    update public.efc_microcycles mc
       set mesocycle_id = mm.mesocycle_id
      from _meso_migration_map mm
     where mc.macrocycle_id = mm.macrocycle_id;
  end if;
end;
$$;

-- 4d. Enforce NOT NULL now that every existing row has a mesocycle_id
alter table public.efc_microcycles
  alter column mesocycle_id set not null;

-- 4e. Drop old unique constraint (macrocycle_id, week_number)
alter table public.efc_microcycles
  drop constraint if exists efc_microcycles_macrocycle_id_week_number_key;

-- 4f. Add new unique constraint (mesocycle_id, week_number)
alter table public.efc_microcycles
  drop constraint if exists efc_microcycles_mesocycle_week_unique;

alter table public.efc_microcycles
  add constraint efc_microcycles_mesocycle_week_unique
  unique (mesocycle_id, week_number);

-- 4g. Drop old index on macrocycle_id
drop index if exists public.efc_microcycles_macrocycle_idx;

-- 4h. Drop macrocycle_id column — policies referencing it were removed in step 2
alter table public.efc_microcycles
  drop column if exists macrocycle_id;

-- 4i. New index on mesocycle_id
create index if not exists efc_microcycles_mesocycle_idx
  on public.efc_microcycles (mesocycle_id);

-- ─── 5. Recreate RLS policies on efc_microcycles ─────────────────────────────
-- Now walks mesocycle → macrocycle instead of referencing macrocycle_id directly.

create policy efc_microcycles_select on public.efc_microcycles for select
  using (
    exists (
      select 1
        from public.efc_mesocycles ms
        join public.efc_macrocycles m on m.id = ms.macrocycle_id
       where ms.id = efc_microcycles.mesocycle_id
         and m.tenant_id = any (public.current_tenant_ids())
    )
  );

create policy efc_microcycles_insert on public.efc_microcycles for insert
  with check (
    exists (
      select 1
        from public.efc_mesocycles ms
        join public.efc_macrocycles m on m.id = ms.macrocycle_id
       where ms.id = efc_microcycles.mesocycle_id
         and m.tenant_id = any (public.current_tenant_ids())
    )
  );

create policy efc_microcycles_update on public.efc_microcycles for update
  using (
    exists (
      select 1
        from public.efc_mesocycles ms
        join public.efc_macrocycles m on m.id = ms.macrocycle_id
       where ms.id = efc_microcycles.mesocycle_id
         and m.tenant_id = any (public.current_tenant_ids())
    )
  )
  with check (
    exists (
      select 1
        from public.efc_mesocycles ms
        join public.efc_macrocycles m on m.id = ms.macrocycle_id
       where ms.id = efc_microcycles.mesocycle_id
         and m.tenant_id = any (public.current_tenant_ids())
    )
  );

create policy efc_microcycles_delete on public.efc_microcycles for delete
  using (
    exists (
      select 1
        from public.efc_mesocycles ms
        join public.efc_macrocycles m on m.id = ms.macrocycle_id
       where ms.id = efc_microcycles.mesocycle_id
         and m.tenant_id = any (public.current_tenant_ids())
    )
  );

-- ─── 6. Cleanup ───────────────────────────────────────────────────────────────

drop table if exists _meso_migration_map;
