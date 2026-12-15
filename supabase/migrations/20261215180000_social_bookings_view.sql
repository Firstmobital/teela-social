-- teela social · 10 · read-only bookings feed for "which ads bring bookings", + weekly follower refresh.
-- Reads public.reservations through a view: no writes, no triggers, nothing changed in public.
-- Only non-personal columns: no guest name, mobile, email, notes, special requests, agency contacts or gst details.

create view social.bookings as
select
  r.id,
  r.created_at,                    -- when the booking was made
  r.checkin_date,
  r.checkout_date,
  (r.checkout_date - r.checkin_date) as nights,
  r.room_type,
  r.num_rooms,
  r.total_amount,
  r.status,
  r.booking_source,                -- where it came from, as the resort app records it
  r.booked_via,
  r.reservation_type
from public.reservations r;

revoke all on social.bookings from anon, authenticated;

-- which booking_source / booked_via values count as "came from instagram / meta ads" (picked on the ads page)
alter table social.settings add column meta_booking_sources text[] not null default '{}';

-- refresh creators' follower counts every sunday 10:07 IST (04:37 UTC)
select cron.schedule('ig-outreach-weekly', '37 4 * * 0', $job$
  select net.http_post(
    url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-outreach',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
    body := '{"all": true}'::jsonb, timeout_milliseconds := 150000)
  from vault.decrypted_secrets s where s.name = 'social_ig_sync_key';
$job$);
