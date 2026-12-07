-- Initial Birka schema. Review and approve before applying to the hosted project.
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  email text not null,
  role text not null default 'guest' check (role in ('guest', 'staff')),
  room_number text not null default '312' check (char_length(btrim(room_number)) between 1 and 12),
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z][a-z0-9-]*$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '',
  category text not null,
  price numeric(10,2) not null default 0 check (price >= 0),
  is_active boolean not null default true
);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  room_number text not null,
  quantity integer not null default 1 check (quantity between 1 and 6),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  total_amount numeric(12,2) generated always as (quantity * unit_price) stored,
  comment text not null default '' check (char_length(comment) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'paused', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_requests_user_created_idx on public.service_requests(user_id, created_at desc);
create index service_requests_service_idx on public.service_requests(service_id);

create function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'staff');
$$;
revoke all on function private.is_staff() from public, anon, authenticated;
grant execute on function private.is_staff() to authenticated;

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name, email, role)
  values (new.id, coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 80), ''), 'Гость'),
    coalesce(new.email, ''), 'guest');
  return new;
end;
$$;
revoke all on function private.create_profile() from public, anon, authenticated;
create trigger birka_create_profile after insert on auth.users
for each row execute function private.create_profile();

-- Handle any accounts created before this migration; no metadata role is trusted.
insert into public.profiles(id, display_name, email)
select id, coalesce(nullif(left(btrim(raw_user_meta_data ->> 'display_name'), 80), ''), 'Гость'), coalesce(email, '')
from auth.users on conflict (id) do nothing;

create function private.validate_service_request() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  staff boolean := private.is_staff();
begin
  if actor is null then raise exception using errcode = '42501', message = 'Authentication required'; end if;
  if tg_op = 'INSERT' then
    if new.user_id <> actor then raise exception using errcode = '42501', message = 'Invalid owner'; end if;
    if new.status <> 'pending' then raise exception using errcode = '42501', message = 'Invalid initial status'; end if;
    select price into new.unit_price from public.services where id = new.service_id and is_active;
    if not found then raise exception using errcode = '23514', message = 'Service unavailable'; end if;
    select room_number into new.room_number from public.profiles where id = actor;
    if not found then raise exception using errcode = '23514', message = 'Profile required'; end if;
    new.created_at := now();
  else
    if new.id is distinct from old.id or new.user_id is distinct from old.user_id
      or new.service_id is distinct from old.service_id
      or new.created_at is distinct from old.created_at then
      raise exception using errcode = '42501', message = 'Immutable request fields';
    end if;
    if not staff then
      if old.user_id <> actor or old.status <> 'pending' or new.status <> old.status then
        raise exception using errcode = '42501', message = 'Request cannot be edited';
      end if;
    end if;
    new.room_number := old.room_number;
    new.unit_price := old.unit_price;
  end if;
  new.comment := btrim(new.comment);
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.validate_service_request() from public, anon, authenticated;
create trigger birka_validate_request before insert or update on public.service_requests
for each row execute function private.validate_service_request();

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.service_requests enable row level security;

revoke all on public.profiles, public.services, public.service_requests from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles, public.services, public.service_requests to authenticated;
grant insert (user_id, service_id, quantity, comment) on public.service_requests to authenticated;
grant update (quantity, comment, status) on public.service_requests to authenticated;
grant delete on public.service_requests to authenticated;

create policy profiles_read on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select private.is_staff()));
create policy services_read on public.services for select to authenticated using (true);
create policy requests_read on public.service_requests for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy requests_insert on public.service_requests for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending');
create policy requests_update on public.service_requests for update to authenticated
using ((user_id = (select auth.uid()) and status = 'pending') or (select private.is_staff()))
with check (user_id = (select auth.uid()) or (select private.is_staff()));
create policy requests_delete on public.service_requests for delete to authenticated
using ((user_id = (select auth.uid()) and status = 'pending') or (select private.is_staff()));

insert into public.services(slug, name, description, category, price) values
('cleaning', 'Уборка номера', 'Уборка комнаты и ванной.', 'Уборка и обслуживание', 0),
('linen', 'Замена белья', 'Комплект свежего постельного белья.', 'Уборка и обслуживание', 0),
('towels', 'Замена полотенец', 'Комплект свежих полотенец.', 'Уборка и обслуживание', 0),
('toiletries', 'Пополнить косметику', 'Пополнение гигиенических принадлежностей.', 'Уборка и обслуживание', 0),
('blanket', 'Дополнительное одеяло', 'Дополнительное одеяло в номер.', 'Комфорт', 0),
('pillow', 'Дополнительная подушка', 'Дополнительная подушка в номер.', 'Комфорт', 100),
('wifi', 'Помощь с Wi-Fi', 'Помощь с подключением к сети.', 'Комфорт', 0),
('breakfast', 'Завтрак в номер', 'Доставка завтрака.', 'Еда и напитки', 0),
('minibar', 'Пополнить мини-бар', 'Пополнение мини-бара.', 'Еда и напитки', 0),
('early', 'Ранний заезд', 'Запрос раннего заезда.', 'Проживание', 0),
('late', 'Поздний выезд', 'Запрос позднего выезда.', 'Проживание', 0);

-- Only pillow has an agreed demo tariff (100 RUB). Other seed prices are
-- placeholders, NOT free offers; keep ordering disabled until configured.
update public.services set is_active = false where slug <> 'pillow';

commit;
