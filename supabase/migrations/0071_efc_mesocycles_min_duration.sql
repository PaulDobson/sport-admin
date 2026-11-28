-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 0071: Relax efc_mesocycles minimum duration to 1 week
--
-- The original constraint required (week_end - week_start + 1) BETWEEN 2 AND 6.
-- Short macrocycles (< 6 weeks total) can legitimately produce periods with
-- only 1 week. This migration lowers the minimum to 1.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.efc_mesocycles
  drop constraint if exists efc_mesocycles_check1;

alter table public.efc_mesocycles
  add constraint efc_mesocycles_duration_check
  check ((week_end - week_start + 1) between 1 and 6);
