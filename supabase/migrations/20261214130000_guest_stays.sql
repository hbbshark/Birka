-- Hotel assigns bookings to a guest. Adding one only exposes that guest's own row.
begin;
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code ~ '^[0-9]{1,20}$'),
  room_number text not null check (length(room_number) between 1 and 12),
  floor integer not null,
  city text not null, address text not null, dates text not null,
  guests integer not null check (guests > 0),
  state text not null default 'hidden' check (state in ('active','upcoming','archived','hidden')),
  entered boolean not null default false,
  unique(user_id,code)
);
create unique index one_current_booking on public.bookings(user_id) where state='active';
alter table public.bookings enable row level security;
revoke all on public.bookings from public, anon, authenticated;
grant select on public.bookings to authenticated;
create policy read_my_bookings on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) and state <> 'hidden');

-- Keep the existing instructional stay and its actual profile room.
create function private.demo_stay(owner_id uuid, room text) returns void
language sql security definer set search_path = '' as $$
  insert into public.bookings(user_id,code,room_number,floor,city,address,dates,guests,state)
    values(owner_id,'1001',room,case when room ~ '^[0-9]{3}$' then left(room,1)::int else 3 end,
      'Санкт-Петербург','Садовая, 67','12–16 октября 2026',2,'active'),
      (owner_id,'1002','206',2,'Москва','Персиковая, 151','14–18 декабря 2026',1,'hidden');
$$;
revoke all on function private.demo_stay(uuid,text) from public, anon, authenticated;
select private.demo_stay(id, room_number) from public.profiles where role='guest';
create function private.init_stay() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role='guest' then perform private.demo_stay(new.id,new.room_number); end if;
  return new;
end;
$$;
revoke all on function private.init_stay() from public, anon, authenticated;
create trigger init_stay after insert on public.profiles for each row execute function private.init_stay();

alter table public.service_requests add column booking_id uuid references public.bookings(id) on delete set null;
-- Historical rows retain NULL and belong to the initial stay (1001).
grant insert (booking_id) on public.service_requests to authenticated;
create function private.bind_stay() returns trigger language plpgsql security definer set search_path = '' as $$
declare requested uuid := new.booking_id;
begin
  select id,room_number into new.booking_id,new.room_number from public.bookings
    where user_id=new.user_id and state='active' for share;
  if not found or (requested is not null and requested <> new.booking_id) then raise exception using errcode='23514', message='Active booking required'; end if;
  return new;
end;
$$;
revoke all on function private.bind_stay() from public, anon, authenticated;
-- Runs after birka_validate_request, which fills the legacy profile room.
create trigger link_active_stay before insert on public.service_requests for each row execute function private.bind_stay();

create function public.change_stay(operation text, target text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  selected public.bookings;
begin
  perform 1 from public.profiles where id=actor and role='guest' for update;
  if not found then return false; end if;
  select * into selected from public.bookings where user_id=actor and code=target for update;
  if not found then return false; end if;
  if operation='add' and selected.state='hidden' then
    update public.bookings set state=case when exists(select from public.bookings where user_id=actor and state='active')
      then 'upcoming' else 'active' end where id=selected.id;
  elsif operation='select' and selected.state='upcoming' then
    update public.bookings set state='upcoming' where user_id=actor and state='active';
    update public.bookings set state='active' where id=selected.id;
  elsif operation='remove' and selected.state in ('active','upcoming') then
    update public.bookings set state='hidden' where id=selected.id;
    if selected.state='active' then
      update public.bookings set state='active' where id=(select id from public.bookings
        where user_id=actor and state='upcoming' order by code limit 1);
    end if;
  elsif operation='enter' and selected.state='active' then
    update public.bookings set entered=true where id=selected.id;
  else return false;
  end if;
  return true;
end;
$$;
revoke all on function public.change_stay(text,text) from public, anon;
grant execute on function public.change_stay(text,text) to authenticated;

-- Reject incomplete inspections even if the UI is bypassed.
create function private.valid_inspection(payload jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  photo jsonb;
begin
  if jsonb_typeof(payload) <> 'array' or jsonb_array_length(payload) <> 7
    or octet_length(payload::text) >= 900000 then return false; end if;
  for item in select value from jsonb_array_elements(payload) loop
    if jsonb_typeof(item) <> 'object' or not (item ?& array['rating','comment','photos'])
       or item->'rating' not in ('1'::jsonb,'2'::jsonb,'3'::jsonb)
       or jsonb_typeof(item->'comment') <> 'string' or length(item->>'comment') > 500
       or jsonb_typeof(item->'photos') <> 'array' or jsonb_array_length(item->'photos') > 2
       then return false; end if;
    for photo in select value from jsonb_array_elements(item->'photos') loop
      if jsonb_typeof(photo) <> 'string' or length(photo::text) > 56002
        or (photo #>> '{}') !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$' then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function private.valid_inspection(jsonb) from public,anon;
grant execute on function private.valid_inspection(jsonb) to authenticated;
create table public.inspections (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  answers jsonb not null check (private.valid_inspection(answers)),
  created_at timestamptz not null default now()
);
alter table public.inspections enable row level security;
revoke all on public.inspections from public,anon,authenticated;
grant insert (booking_id,answers) on public.inspections to authenticated;
-- The public staff demo must not expose guest photos. Only the DB owner can review them.
create policy guest_inspects on public.inspections for insert to authenticated with check (
  exists (select from public.bookings where id=booking_id and user_id=auth.uid() and state='active' and entered)
);
notify pgrst, 'reload schema';
commit;
