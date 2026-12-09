-- Figma tariffs and service forms, 09.12.2026. Review before applying.
-- No historical tariffs/requests or RLS policies are overwritten.
begin;
alter table public.services add column if not exists pricing_mode text not null default 'fixed'
  check (pricing_mode in ('fixed','free','on_request'));
alter table public.service_requests add column if not exists requested_time time;
alter table public.service_requests add column if not exists pricing_pending boolean not null default false;

grant insert (requested_time), update (requested_time) on public.service_requests to authenticated;

update public.services s set price = v.price, pricing_mode = v.mode, is_active = true
from (values
  ('pillow',100::numeric,'fixed'), ('blanket',100,'fixed'),
  ('linen',400,'fixed'), ('towels',150,'fixed'), ('cleaning',500,'fixed'),
  ('toiletries',100,'fixed'), ('breakfast',900,'fixed'), ('minibar',200,'fixed'),
  ('wifi',0,'free'), ('early',0,'on_request'), ('late',0,'on_request')
) as v(slug,price,mode) where s.slug=v.slug;

create or replace function private.validate_service_request() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  staff boolean := private.is_staff();
  order_slug text;
begin
  if actor is null then raise exception using errcode = '42501', message = 'Authentication required'; end if;
  if tg_op = 'INSERT' then
    if new.user_id <> actor then raise exception using errcode = '42501', message = 'Invalid owner'; end if;
    if new.status <> 'pending' then raise exception using errcode = '42501', message = 'Invalid initial status'; end if;
    select price, pricing_mode = 'on_request', slug into new.unit_price, new.pricing_pending, order_slug
    from public.services where id = new.service_id and is_active;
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
    new.pricing_pending := old.pricing_pending;
    select slug into order_slug from public.services where id = old.service_id;
  end if;
  if order_slug not in ('pillow','blanket','linen','towels','breakfast') and new.quantity <> 1 then
    raise exception using errcode = '23514', message = 'Quantity must be one for this service';
  end if;
  if order_slug in ('cleaning','breakfast','early','late') then
    if new.requested_time is null then
      if tg_op = 'INSERT' then
        raise exception using errcode = '23514', message = 'Requested time required';
      elsif old.requested_time is not null then
        raise exception using errcode = '23514', message = 'Requested time required';
      end if;
    end if;
    if order_slug = 'cleaning' and new.requested_time is not null
      and (new.requested_time < time '08:00' or new.requested_time > time '22:00') then
      raise exception using errcode = '23514', message = 'Cleaning time outside availability';
    end if;
    if new.requested_time is not null and (extract(second from new.requested_time) <> 0 or extract(hour from new.requested_time) >= 24) then
      raise exception using errcode = '23514', message = 'Minute precision required';
    end if;
  elsif new.requested_time is not null then
    raise exception using errcode = '23514', message = 'Time not applicable';
  end if;
  new.comment := btrim(new.comment);
  if order_slug in ('wifi','toiletries','minibar') and char_length(new.comment) = 0 then
    raise exception using errcode = '23514', message = 'Request details required';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.validate_service_request() from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
