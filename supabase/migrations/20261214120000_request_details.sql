begin;
alter table public.service_requests
  drop constraint service_requests_quantity_check,
  add constraint service_requests_quantity_check check (quantity between 1 and 9),
  add column submission_key text check (submission_key ~ '^[0-9a-f]{32}$'),
  add constraint unique_submission unique (user_id, submission_key),
  add column expected_at timestamptz,
  add column request_number bigint generated always as identity;
create unique index service_requests_number on public.service_requests(request_number);
grant insert (submission_key) on public.service_requests to authenticated;
-- Existing grants are column-specific. Only hotel staff can set an ETA.
create function public.set_request_eta(request_id uuid, eta timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise insufficient_privilege; end if;
  update public.service_requests set expected_at = eta
    where id = request_id and status in ('pending','in_progress','paused');
  if not found then raise exception 'Request unavailable'; end if;
end;
$$;
revoke all on function public.set_request_eta(uuid,timestamptz) from public, anon;
grant execute on function public.set_request_eta(uuid,timestamptz) to authenticated;
notify pgrst, 'reload schema';
commit;
