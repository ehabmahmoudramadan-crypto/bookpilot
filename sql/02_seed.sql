-- BookPilot demo data: Glow Studio (primary tenant) and Northside Barbers (second tenant,
-- used to prove row-level security keeps tenants apart).
set search_path = public, extensions;

-- ---------------------------------------------------------------- accounts
create or replace function public.bp_seed_auth_user(p_email text, p_password text, p_name text)
returns uuid language plpgsql security definer set search_path = public, auth, extensions as $$
declare uid uuid;
begin
  select id into uid from auth.users where email = lower(p_email);
  if uid is not null then return uid; end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(p_email),
            crypt(p_password, gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', p_name), now(), now());
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid,
            jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true),
            'email', uid::text, now(), now(), now());
  return uid;
end $$;

select public.bp_seed_auth_user('demo@bookpilot.app', 'BookPilot2026!', 'Layla Hassan');
select public.bp_seed_auth_user('omar@bookpilot.app', 'BookPilot2026!', 'Omar Farouk');
select public.bp_seed_auth_user('yara@bookpilot.app', 'BookPilot2026!', 'Yara Kamal');
select public.bp_seed_auth_user('rival@bookpilot.app', 'BookPilot2026!', 'Karim Fahmy');

-- -------------------------------------------------------------- Glow Studio
insert into public.bp_businesses (name, slug, timezone, currency, brand_color, accent_color, headline, about,
  cover_color, phone, email, address, website, deposit_pct, no_show_fee, cancel_window_hours, slot_step_min, buffer_min, auto_confirm)
values ('Glow Studio', 'glow-studio', 'Africa/Cairo', 'USD', '#7657E8', '#C4E7D4',
  'Hair, skin and nails in Maadi - booked in under a minute',
  'A four-chair studio in Maadi. Colour, cuts and skin treatments by a small team that knows your hair. Open every day but Monday.',
  'lavender', '+20 100 555 0142', 'hello@glowstudio.app', '14 Road 9, Maadi, Cairo', 'https://glowstudio.app',
  25, 15, 24, 15, 0, true)
on conflict (slug) do nothing;

do $$
declare b_id uuid;
begin
  select id into b_id from public.bp_businesses where slug = 'glow-studio';

  insert into public.bp_staff (business_id, user_id, name, email, phone, title, role, color, bio)
  values
    (b_id, (select id from auth.users where email='demo@bookpilot.app'), 'Layla Hassan', 'demo@bookpilot.app', '+20 100 555 0142', 'Founder & senior stylist', 'owner', '#7657E8',
     'Opened Glow Studio in 2019. Cuts, colour correction and bridal work.'),
    (b_id, (select id from auth.users where email='omar@bookpilot.app'), 'Omar Farouk', 'omar@bookpilot.app', '+20 100 555 0199', 'Studio manager', 'manager', '#3E9C6B',
     'Runs the floor, takes the bookings nobody else can fit in.'),
    (b_id, null, 'Nour Adel', 'nour@glowstudio.app', '+20 100 555 0121', 'Colour specialist', 'staff', '#C08A2E',
     'Balayage, gloss and anything involving foils.'),
    (b_id, (select id from auth.users where email='yara@bookpilot.app'), 'Yara Kamal', 'yara@bookpilot.app', '+20 100 555 0163', 'Skin therapist', 'staff', '#A34C6B',
     'Facials, brows and a very calm playlist.')
  on conflict do nothing;

  insert into public.bp_services (business_id, name, description, category, duration_min, price, deposit_required, color, position)
  values
    (b_id, 'Signature cut & finish', 'Consultation, wash, cut and blow-dry.', 'Hair', 45, 55, false, 'lavender', 0),
    (b_id, 'Balayage & gloss', 'Freehand lightening with a gloss finish. Includes a bond treatment.', 'Colour', 150, 210, true, 'mint', 1),
    (b_id, 'Blow-dry', 'Wash and style, no cut.', 'Hair', 30, 35, false, 'lavender', 2),
    (b_id, 'Glow facial', 'Double cleanse, exfoliation, mask and massage.', 'Skin', 60, 85, false, 'mint', 3),
    (b_id, 'Gel manicure', 'Shape, cuticle work and gel colour.', 'Nails', 40, 40, false, 'lavender', 4),
    (b_id, 'Bridal styling', 'Trial-notes hairstyle for the day, on location or in studio.', 'Bridal', 90, 180, true, 'mint', 5);

  -- who delivers what
  insert into public.bp_service_staff (business_id, service_id, staff_id)
  select b_id, sv.id, st.id
  from public.bp_services sv
  join public.bp_staff st on st.business_id = b_id
  where sv.business_id = b_id and (
    (st.name = 'Layla Hassan' and sv.name in ('Signature cut & finish','Balayage & gloss','Blow-dry','Bridal styling')) or
    (st.name = 'Omar Farouk'  and sv.name in ('Signature cut & finish','Blow-dry','Glow facial')) or
    (st.name = 'Nour Adel'    and sv.name in ('Balayage & gloss','Blow-dry','Signature cut & finish')) or
    (st.name = 'Yara Kamal'   and sv.name in ('Glow facial','Gel manicure','Blow-dry'))
  );

  -- weekly hours: Tuesday to Saturday full days, Sunday a short one, Monday closed
  insert into public.bp_availability (business_id, staff_id, weekday, start_min, end_min)
  select b_id, st.id, d, 540, 1080
  from public.bp_staff st, generate_series(2, 6) d
  where st.business_id = b_id;

  insert into public.bp_availability (business_id, staff_id, weekday, start_min, end_min)
  select b_id, st.id, 0, 660, 1020
  from public.bp_staff st
  where st.business_id = b_id and st.name in ('Layla Hassan','Yara Kamal');

  insert into public.bp_availability (business_id, staff_id, weekday, start_min, end_min)
  select b_id, st.id, 0, 720, 1080
  from public.bp_staff st
  where st.business_id = b_id and st.name = 'Omar Farouk';

  -- one day off next week for Nour
  insert into public.bp_time_off (business_id, staff_id, starts_at, ends_at, reason)
  select b_id, st.id,
         ((now() at time zone 'Africa/Cairo')::date + 4)::timestamp at time zone 'Africa/Cairo',
         ((now() at time zone 'Africa/Cairo')::date + 5)::timestamp at time zone 'Africa/Cairo',
         'Annual leave'
  from public.bp_staff st where st.business_id = b_id and st.name = 'Nour Adel';
end $$;

-- ----------------------------------------------------------------- customers
insert into public.bp_customers (business_id, name, email, phone, notes, tags, marketing_opt_in)
select b.id, x.name, x.email, x.phone, x.notes, x.tags, x.opt
from public.bp_businesses b,
(values
  ('Sara Nabil', 'sara.nabil@example.com', '+20 100 111 2233', 'Prefers morning slots. Allergic to ammonia colour.', array['regular','colour'], true),
  ('Mariam Adel', 'mariam.adel@example.com', '+20 100 222 3344', 'Bridal client, wedding in March.', array['bridal','vip'], true),
  ('Hana Youssef', 'hana.youssef@example.com', '+20 100 333 4455', null, array['regular'], false),
  ('Dina Samir', 'dina.samir@example.com', '+20 100 444 5566', 'Sensitive scalp.', array['skin'], true),
  ('Rana Khaled', 'rana.khaled@example.com', '+20 100 555 6677', null, array['nails'], false),
  ('Yasmine Fathy', 'yasmine.fathy@example.com', '+20 100 666 7788', 'Books every 6 weeks.', array['regular','colour'], true),
  ('Salma Hany', 'salma.hany@example.com', '+20 100 777 8899', null, array['new'], false),
  ('Nada Ezzat', 'nada.ezzat@example.com', '+20 100 888 9900', 'No fragrance products.', array['skin','vip'], true),
  ('Farida Ali', 'farida.ali@example.com', '+20 100 999 0011', null, array['regular'], false),
  ('Aya Mostafa', 'aya.mostafa@example.com', '+20 101 111 2233', 'Cancelled twice last minute.', array['at-risk'], false),
  ('Menna Tarek', 'menna.tarek@example.com', '+20 101 222 3344', null, array['colour'], true),
  ('Habiba Sherif', 'habiba.sherif@example.com', '+20 101 333 4455', 'Referred by Mariam.', array['new'], false),
  ('Nourhan Magdy', 'nourhan.magdy@example.com', '+20 101 444 5566', null, array['regular','skin'], true),
  ('Passant Emad', 'passant.emad@example.com', '+20 101 555 6677', 'Likes a long blow-dry.', array['regular'], false),
  ('Reem Wagih', 'reem.wagih@example.com', '+20 101 666 7788', null, array['nails'], false),
  ('Dalia Fouad', 'dalia.fouad@example.com', '+20 101 777 8899', 'Travels often, prefers late slots.', array['vip','colour'], true),
  ('Heba Adel', 'heba.adel@example.com', '+20 101 888 9900', null, array['new'], false),
  ('Shaimaa Gamal', 'shaimaa.gamal@example.com', '+20 101 999 0011', 'Gift card customer.', array['regular'], false)
) as x(name, email, phone, notes, tags, opt)
where b.slug = 'glow-studio'
on conflict do nothing;

-- ------------------------------------------------------------------ bookings
do $$
declare
  b_id uuid;
  d date;
  st record;
  svc record;
  cust uuid;
  start_ts timestamptz;
  dur int;
  stat text;
  bid uuid;
  slot_min int;
  slots int[] := array[540, 690, 870];
  base date;
begin
  select id into b_id from public.bp_businesses where slug = 'glow-studio';
  base := (now() at time zone 'Africa/Cairo')::date;

  for d in select generate_series((base - 56)::timestamp, (base + 13)::timestamp, interval '1 day')::date loop
    for st in select * from public.bp_staff where business_id = b_id and active loop
      if not exists (select 1 from public.bp_availability a where a.staff_id = st.id and a.weekday = extract(dow from d)::int) then
        continue;
      end if;
      foreach slot_min in array slots loop
        if random() < 0.42 then continue; end if;
        select sv.* into svc
        from public.bp_services sv
        join public.bp_service_staff ss on ss.service_id = sv.id
        where ss.staff_id = st.id and sv.business_id = b_id
        order by random() limit 1;
        if svc is null then continue; end if;
        start_ts := (d::timestamp + make_interval(mins => slot_min)) at time zone 'Africa/Cairo';
        dur := svc.duration_min;
        if start_ts < now() then
          stat := case when random() < 0.87 then 'completed' when random() < 0.55 then 'no_show' else 'cancelled' end;
        else
          stat := case when random() < 0.88 then 'confirmed' else 'pending' end;
        end if;
        select id into cust from public.bp_customers where business_id = b_id order by random() limit 1;
        bid := null;
        begin
          insert into public.bp_bookings (business_id, service_id, staff_id, customer_id, starts_at, ends_at,
                                          status, price, source, cancel_reason, cancelled_at)
          values (b_id, svc.id, st.id, cust, start_ts, start_ts + make_interval(mins => dur), stat, svc.price,
                  case when random() < 0.38 then 'public' else 'staff' end,
                  case when stat = 'cancelled' then 'Changed plans' end,
                  case when stat = 'cancelled' then start_ts - interval '2 days' end)
          returning id into bid;
        exception when exclusion_violation then bid := null;
        end;
        if bid is null then continue; end if;

        if stat = 'completed' then
          insert into public.bp_payments (business_id, booking_id, amount, kind, method, status, created_at)
          values (b_id, bid, svc.price, 'balance', case when random() < 0.55 then 'card' else 'cash' end, 'paid', start_ts);
          if svc.deposit_required then
            insert into public.bp_payments (business_id, booking_id, amount, kind, method, status, created_at)
            values (b_id, bid, round(svc.price * 0.25, 2), 'deposit', 'card', 'paid', start_ts - interval '5 days');
          end if;
        elsif stat = 'no_show' then
          insert into public.bp_payments (business_id, booking_id, amount, kind, method, status, created_at)
          values (b_id, bid, 15, 'no_show_fee', 'card', 'paid', start_ts + interval '1 hour');
        elsif stat in ('confirmed','pending') and svc.deposit_required then
          insert into public.bp_payments (business_id, booking_id, amount, kind, method, status, created_at)
          values (b_id, bid, round(svc.price * 0.25, 2), 'deposit', 'card',
                  case when random() < 0.5 then 'paid' else 'due' end, now() - interval '1 day');
        end if;
      end loop;
    end loop;
  end loop;
end $$;

-- ------------------------------------------------------------------ activity
insert into public.bp_activity (business_id, kind, body, actor, created_at)
select b.id, x.kind, x.body, x.actor, now() - (x.ago || ' hours')::interval
from public.bp_businesses b,
(values
  ('settings', 'Deposit policy set to 25% on colour and bridal services', 'Layla Hassan', 6),
  ('service', 'Bridal styling now takes 90 minutes', 'Layla Hassan', 22),
  ('staff', 'Yara Kamal added to the team', 'Layla Hassan', 48),
  ('booking', 'Online booking page shared on Instagram', 'Omar Farouk', 70)
) as x(kind, body, actor, ago)
where b.slug = 'glow-studio';

-- ------------------------------------------------- second tenant: Northside
insert into public.bp_businesses (name, slug, timezone, currency, brand_color, accent_color, headline, about,
  cover_color, phone, email, address, deposit_pct, no_show_fee, cancel_window_hours, slot_step_min, auto_confirm)
values ('Northside Barbers', 'northside-barbers', 'Africa/Cairo', 'EGP', '#3B6FA8', '#F0DCB2',
  'Sharp cuts, no waiting', 'A two-chair barbershop in Zamalek.', 'mint',
  '+20 100 777 1234', 'hello@northsidebarbers.app', '3 Brazil Street, Zamalek, Cairo', 0, 0, 12, 20, true)
on conflict (slug) do nothing;

do $$
declare b2 uuid; s1 uuid; s2 uuid; c1 uuid; d date; stf record; svc record; start_ts timestamptz; bid uuid;
begin
  select id into b2 from public.bp_businesses where slug = 'northside-barbers';
  insert into public.bp_staff (business_id, user_id, name, email, title, role, color)
  values
    (b2, (select id from auth.users where email='rival@bookpilot.app'), 'Karim Fahmy', 'rival@bookpilot.app', 'Owner & barber', 'owner', '#3B6FA8'),
    (b2, null, 'Tarek Sobhy', 'tarek@northsidebarbers.app', 'Barber', 'staff', '#C08A2E');

  insert into public.bp_services (business_id, name, description, category, duration_min, price, color, position)
  values
    (b2, 'Skin fade', 'Clipper fade with a razor finish.', 'Cut', 40, 250, 'mint', 0),
    (b2, 'Beard trim & shape', 'Trim, line-up and hot towel.', 'Beard', 25, 150, 'lavender', 1),
    (b2, 'Cut & beard', 'The full reset.', 'Cut', 60, 350, 'mint', 2);

  insert into public.bp_service_staff (business_id, service_id, staff_id)
  select b2, sv.id, stf2.id from public.bp_services sv, public.bp_staff stf2
  where sv.business_id = b2 and stf2.business_id = b2;

  insert into public.bp_availability (business_id, staff_id, weekday, start_min, end_min)
  select b2, stf3.id, d2, 600, 1200 from public.bp_staff stf3, generate_series(1,6) d2 where stf3.business_id = b2;

  insert into public.bp_customers (business_id, name, email, phone)
  values (b2, 'Mahmoud Zaki', 'mahmoud.zaki@example.com', '+20 122 000 1111'),
         (b2, 'Amr Salah', 'amr.salah@example.com', '+20 122 000 2222'),
         (b2, 'Khaled Ibrahim', 'khaled.ibrahim@example.com', '+20 122 000 3333');

  for d in select generate_series((((now() at time zone 'Africa/Cairo')::date - 10)::timestamp), (((now() at time zone 'Africa/Cairo')::date + 5)::timestamp), interval '1 day')::date loop
    for stf in select * from public.bp_staff where business_id = b2 loop
      if not exists (select 1 from public.bp_availability a where a.staff_id = stf.id and a.weekday = extract(dow from d)::int) then continue; end if;
      select * into svc from public.bp_services where business_id = b2 order by random() limit 1;
      start_ts := (d::timestamp + make_interval(mins => 600)) at time zone 'Africa/Cairo';
      insert into public.bp_bookings (business_id, service_id, staff_id, customer_id, starts_at, ends_at, status, price, source)
      select b2, svc.id, stf.id, c.id, start_ts, start_ts + make_interval(mins => svc.duration_min),
             case when start_ts < now() then 'completed' else 'confirmed' end, svc.price, 'staff'
      from public.bp_customers c where c.business_id = b2 order by random() limit 1
      on conflict do nothing;
    end loop;
  end loop;
end $$;


-- GoTrue scans these as strings; a NULL breaks password sign-in with
-- "Database error querying schema", so normalise them on the seeded accounts.
do $$
declare c text; cols text[];
begin
  select array_agg(column_name) into cols from information_schema.columns
   where table_schema='auth' and table_name='users'
     and column_name in ('confirmation_token','email_change','email_change_token_new','email_change_token_current',
                         'recovery_token','phone_change','phone_change_token','reauth_token');
  foreach c in array cols loop
    execute format('update auth.users set %I = %L where %I is null', c, '', c);
  end loop;
end $$;

drop function if exists public.bp_seed_auth_user(text, text, text);

select b.slug, (select count(*) from public.bp_bookings bk where bk.business_id = b.id) as bookings,
       (select count(*) from public.bp_customers c where c.business_id = b.id) as customers
from public.bp_businesses b order by b.slug;
