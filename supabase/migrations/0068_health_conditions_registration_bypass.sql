-- Allow inserting health conditions during student registration without
-- requiring a prior health consent record. Any other source still requires
-- the full can_process_student_health check (policy approval + consent).

drop policy if exists health_conditions_insert on public.health_conditions;
create policy health_conditions_insert on public.health_conditions for insert
  with check (
    case
      when source = 'student_registration'
        then public.can_access_student_health(tenant_id)
      else public.can_process_student_health(tenant_id, student_id)
    end
  );
