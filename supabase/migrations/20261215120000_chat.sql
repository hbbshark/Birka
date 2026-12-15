begin;

create table public.chat_messages (
  id bigint generated always as identity primary key,
  guest_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid references public.service_requests(id) on delete cascade,
  from_staff boolean not null default private.is_staff(),
  body text not null default '' check (char_length(body) <= 2000),
  photo text check (octet_length(photo) <= 250000 and photo ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$'),
  created_at timestamptz not null default now(),
  check (btrim(body) <> '' or photo is not null)
);
create index chat_guest on public.chat_messages(guest_id,id);
create index chat_request on public.chat_messages(request_id,id);
alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from public, anon, authenticated;
grant select, insert(guest_id,request_id,body,photo) on public.chat_messages to authenticated;
create policy chat_read on public.chat_messages for select to authenticated
using (guest_id = (select auth.uid()) or (select private.is_staff()));
create policy chat_send on public.chat_messages for insert to authenticated with check (
  (guest_id = (select auth.uid()) or (select private.is_staff()))
  and exists (select from public.profiles p where p.id=guest_id and p.role='guest')
  and (request_id is null or exists (
    select from public.service_requests r where r.id=request_id and r.user_id=guest_id
  ))
);

-- Only Wi-Fi descriptions start a conversation automatically.
create function private.chat_wifi() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  if exists (select from public.services where id=new.service_id and slug='wifi')
      and btrim(new.comment) <> '' then
    insert into public.chat_messages(guest_id,request_id,body,from_staff,created_at)
      values(new.user_id,new.id,new.comment,false,new.created_at);
  end if;
  return new;
end;
$$;
revoke all on function private.chat_wifi() from public,anon,authenticated;
create trigger chat_wifi after insert on public.service_requests
for each row execute function private.chat_wifi();

insert into public.chat_messages(guest_id,request_id,body,from_staff,created_at)
select r.user_id,r.id,r.comment,false,r.created_at
from public.service_requests r join public.services s on s.id=r.service_id
where s.slug='wifi' and r.status in ('pending','in_progress','paused') and btrim(r.comment)<>''
order by r.created_at;

create view public.support_inbox with (security_invoker=true) as
select guest_id,display_name,max(m.id) as last_id
from public.chat_messages m join public.profiles p on p.id=m.guest_id
where request_id is null and private.is_staff()
group by guest_id,display_name;
revoke all on public.support_inbox from public,anon,authenticated;
grant select on public.support_inbox to authenticated;
commit;
