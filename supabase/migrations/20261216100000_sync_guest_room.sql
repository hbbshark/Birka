begin;

-- Keep the legacy profile field aligned when a booking becomes active.
-- prepare_first_stay handles the pending welcome screen separately.
create or replace function private.sync_guest_room()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles
  set room_number = new.room_number
  where id = new.user_id and role = 'guest'
    and room_number is distinct from new.room_number;
  return new;
end;
$$;
revoke all on function private.sync_guest_room() from public, anon, authenticated;

create or replace trigger birka_sync_guest_room
after insert or update of state, room_number, user_id on public.bookings
for each row when (new.state = 'active')
execute function private.sync_guest_room();

update public.profiles p
set room_number = b.room_number
from public.bookings b
where p.id = b.user_id and p.role = 'guest' and b.state = 'active'
  and p.room_number is distinct from b.room_number;

commit;

select p.display_name, p.room_number as profile_room, b.room_number as active_room
from public.profiles p
left join public.bookings b on b.user_id = p.id and b.state = 'active'
where p.role = 'guest'
order by p.display_name;
