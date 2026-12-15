begin;

-- Keep all pre-existing stays. New profiles no longer receive the same demo room.
drop trigger init_stay on public.profiles;
alter table public.bookings add column welcome_pending boolean not null default false;
create sequence private.first_stay_code start 684219;

create function public.prepare_first_stay() returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  room integer;
  arrival date := (now() at time zone 'Europe/Moscow')::date;
  departure date := arrival + 4;
  months text[] := array['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  period text;
begin
  perform 1 from public.profiles where id=actor and role='guest' for update;
  if not found then return 'denied'; end if;
  -- Hidden bookings are still assigned. Removing one must not mint another.
  if exists(select from public.bookings where user_id=actor) then
    if exists(select from public.bookings where user_id=actor and (welcome_pending or state='active')) then
      return 'ready';
    end if;
    return 'existing';
  end if;
  -- Serialize selection and insertion, including simultaneous first logins.
  perform pg_catalog.pg_advisory_xact_lock(2192,6614);
  select f*100+n into room from generate_series(1,5) f cross join generate_series(1,20) n
    where not exists (select from public.bookings b where b.room_number=(f*100+n)::text
      and b.city='Санкт-Петербург' and b.address='Садовая, 67' and b.state<>'archived')
    order by random() limit 1;
  if room is null then return 'full'; end if;
  period := extract(day from arrival)::int::text ||
    case when extract(month from arrival)<>extract(month from departure)
      then ' '||months[extract(month from arrival)::int] else '' end ||
    '–'||extract(day from departure)::int||' '||months[extract(month from departure)::int]||' '||extract(year from departure)::int;
  insert into public.bookings(user_id,code,room_number,floor,city,address,dates,guests,state,welcome_pending)
    values(actor,nextval('private.first_stay_code')::text,room::text,room/100,'Санкт-Петербург','Садовая, 67',period,2,'upcoming',true);
  update public.profiles set room_number=room::text where id=actor;
  return 'ready';
end;
$$;
revoke all on function public.prepare_first_stay() from public,anon;
grant execute on function public.prepare_first_stay() to authenticated;

-- The existing change_stay('select', code) authorizes and activates this guest's booking.
create function private.finish_welcome() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.state <> 'upcoming' then new.welcome_pending := false; end if;
  return new;
end;
$$;
revoke all on function private.finish_welcome() from public,anon,authenticated;
create trigger finish_welcome before update of state on public.bookings
for each row when (old.welcome_pending) execute function private.finish_welcome();
commit;
