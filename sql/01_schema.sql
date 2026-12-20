-- BookPilot schema: multi-tenant bookings and appointments with row-level security.
-- Every business row carries business_id; policies key on bp_current_business().
set search_path = public, extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- businesses
create table if not exists public.bp_businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  timezone text not null default 'Africa/Cairo',
  currency text not null default 'USD',
  brand_color text default '#7657E8',
  accent_color text default '#C4E7D4',
  headline text default 'Book your next appointment',
  about text,
  cover_color text default 'lavender',
  phone text, email text, address text, website text,
  deposit_pct numeric not null default 0 check (deposit_pct >= 0 and deposit_pct <= 100),
  no_show_fee numeric not null default 0,
  cancel_window_hours int not null default 24,
  slot_step_min int not null default 15 check (slot_step_min between 5 and 120),
  buffer_min int not null default 0,
  auto_confirm boolean not null default true,
  public_booking boolean not null default true,
  created_at timestamptz default now()
);

-- --------------------------------------------------------------------- staff
create table if not exists public.bp_staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  user_id uuid,
  name text not null,
  email text, phone text, title text,
  role text not null default 'staff' check (role in ('owner','manager','staff')),
  color text default '#7657E8',
  bio text,
  active boolean not null default true,
  created_at timestamptz default now()
);
create unique index if not exists bp_staff_user_key on public.bp_staff(user_id) where user_id is not null;

-- ------------------------------------------------------------------ services
create table if not exists public.bp_services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  name text not null,
  description text,
  category text,
  duration_min int not null default 30 check (duration_min > 0),
  price numeric not null default 0,
  deposit_required boolean not null default false,
  buffer_min int not null default 0,
  color text default 'lavender',
  active boolean not null default true,
  position int default 0,
  created_at timestamptz default now()
);

create table if not exists public.bp_service_staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  service_id uuid not null references public.bp_services(id) on delete cascade,
  staff_id uuid not null references public.bp_staff(id) on delete cascade,
  unique (service_id, staff_id)
);

-- -------------------------------------------------------------- availability
create table if not exists public.bp_availability (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  staff_id uuid not null references public.bp_staff(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_min int not null check (start_min between 0 and 1440),
  end_min int not null check (end_min between 0 and 1440),
  check (end_min > start_min)
);
create index if not exists bp_availability_staff_idx on public.bp_availability(staff_id, weekday);

create table if not exists public.bp_time_off (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  staff_id uuid not null references public.bp_staff(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz default now(),
  check (ends_at > starts_at)
);

-- ----------------------------------------------------------------- customers
create table if not exists public.bp_customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  name text not null,
  email text, phone text,
  notes text,
  tags text[] not null default '{}',
  marketing_opt_in boolean not null default false,
  created_at timestamptz default now()
);
create unique index if not exists bp_customers_email_key on public.bp_customers (business_id, lower(email)) where email is not null;
create index if not exists bp_customers_phone_idx on public.bp_customers (business_id, phone);

-- ------------------------------------------------------------------ bookings
create table if not exists public.bp_bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  reference text not null default 'BP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  service_id uuid not null references public.bp_services(id) on delete restrict,
  staff_id uuid not null references public.bp_staff(id) on delete restrict,
  customer_id uuid not null references public.bp_customers(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('pending','confirmed','completed','cancelled','no_show')),
  price numeric not null default 0,
  deposit_amount numeric not null default 0,
  deposit_paid boolean not null default false,
  notes text,
  source text not null default 'staff' check (source in ('public','staff')),
  rescheduled_from uuid references public.bp_bookings(id) on delete set null,
  cancel_reason text,
  cancelled_at timestamptz,
  created_at timestamptz default now(),
  check (ends_at > starts_at)
);
create index if not exists bp_bookings_start_idx on public.bp_bookings (business_id, starts_at);
create index if not exists bp_bookings_staff_idx on public.bp_bookings (staff_id, starts_at);

-- two live bookings can never occupy the same staff member at the same time
alter table public.bp_bookings drop constraint if exists bp_bookings_no_overlap;
alter table public.bp_bookings add constraint bp_bookings_no_overlap
  exclude using gist (staff_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
  where (status in ('pending','confirmed','completed'));

-- ------------------------------------------------------------------ payments
create table if not exists public.bp_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  booking_id uuid not null references public.bp_bookings(id) on delete cascade,
  amount numeric not null default 0,
  kind text not null default 'deposit' check (kind in ('deposit','balance','no_show_fee','refund')),
  method text not null default 'card' check (method in ('card','cash','transfer','none')),
  status text not null default 'paid' check (status in ('due','paid','refunded')),
  note text,
  created_at timestamptz default now()
);
create index if not exists bp_payments_booking_idx on public.bp_payments(booking_id);

-- ------------------------------------------------------------------ activity
create table if not exists public.bp_activity (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  kind text not null,
  body text not null,
  booking_id uuid references public.bp_bookings(id) on delete set null,
  actor text,
  created_at timestamptz default now()
);

-- ------------------------------------------------------------ tenant helpers
create or replace function public.bp_current_business() returns uuid
language sql stable security definer set search_path = public as $$
  select business_id from public.bp_staff where user_id = auth.uid() limit 1
$$;

create or replace function public.bp_current_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.bp_staff where user_id = auth.uid() limit 1
$$;

create or replace function public.bp_current_staff_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.bp_staff where user_id = auth.uid() limit 1
$$;

-- ----------------------------------------------------------------------- RLS
alter table public.bp_businesses    enable row level security;
alter table public.bp_staff         enable row level security;
alter table public.bp_services      enable row level security;
alter table public.bp_service_staff enable row level security;
alter table public.bp_availability  enable row level security;
alter table public.bp_time_off      enable row level security;
alter table public.bp_customers     enable row level security;
alter table public.bp_bookings      enable row level security;
alter table public.bp_payments      enable row level security;
alter table public.bp_activity      enable row level security;

-- businesses: every member reads their own; owner and manager edit it
drop policy if exists bp_business_read on public.bp_businesses;
create policy bp_business_read on public.bp_businesses for select to authenticated
  using (id = public.bp_current_business());
drop policy if exists bp_business_write on public.bp_businesses;
create policy bp_business_write on public.bp_businesses for update to authenticated
  using (id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'))
  with check (id = public.bp_current_business());

-- staff: everyone in the business reads the roster; only the owner changes it
drop policy if exists bp_staff_read on public.bp_staff;
create policy bp_staff_read on public.bp_staff for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_staff_write on public.bp_staff;
create policy bp_staff_write on public.bp_staff for all to authenticated
  using (business_id = public.bp_current_business() and public.bp_current_role() = 'owner')
  with check (business_id = public.bp_current_business() and public.bp_current_role() = 'owner');

-- services and their staff links: owner and manager manage, all read
drop policy if exists bp_services_read on public.bp_services;
create policy bp_services_read on public.bp_services for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_services_write on public.bp_services;
create policy bp_services_write on public.bp_services for all to authenticated
  using (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'))
  with check (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'));

drop policy if exists bp_service_staff_read on public.bp_service_staff;
create policy bp_service_staff_read on public.bp_service_staff for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_service_staff_write on public.bp_service_staff;
create policy bp_service_staff_write on public.bp_service_staff for all to authenticated
  using (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'))
  with check (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'));

-- availability and time off: staff may set their own; owner and manager set anyone's
drop policy if exists bp_availability_read on public.bp_availability;
create policy bp_availability_read on public.bp_availability for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_availability_write on public.bp_availability;
create policy bp_availability_write on public.bp_availability for all to authenticated
  using (business_id = public.bp_current_business() and (public.bp_current_role() in ('owner','manager') or staff_id = public.bp_current_staff_id()))
  with check (business_id = public.bp_current_business() and (public.bp_current_role() in ('owner','manager') or staff_id = public.bp_current_staff_id()));

drop policy if exists bp_time_off_read on public.bp_time_off;
create policy bp_time_off_read on public.bp_time_off for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_time_off_write on public.bp_time_off;
create policy bp_time_off_write on public.bp_time_off for all to authenticated
  using (business_id = public.bp_current_business() and (public.bp_current_role() in ('owner','manager') or staff_id = public.bp_current_staff_id()))
  with check (business_id = public.bp_current_business() and (public.bp_current_role() in ('owner','manager') or staff_id = public.bp_current_staff_id()));

-- customers, bookings, payments, activity: the whole team works with these
do $$
declare t text;
begin
  foreach t in array array['bp_customers','bp_bookings','bp_payments','bp_activity']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (business_id = public.bp_current_business())', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('create policy %I on public.%I for all to authenticated using (business_id = public.bp_current_business()) with check (business_id = public.bp_current_business())', t || '_write', t);
  end loop;
end $$;

-- explicit grants: creating tables in SQL does not grant them to the API roles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.bp_businesses, public.bp_staff, public.bp_services, public.bp_service_staff,
  public.bp_availability, public.bp_time_off, public.bp_customers, public.bp_bookings,
  public.bp_payments, public.bp_activity
  to authenticated;
grant select on public.bp_businesses, public.bp_services, public.bp_staff, public.bp_service_staff to anon;

-- ------------------------------------------------------- signup: new business
create or replace function public.bp_create_business(p_name text, p_owner text, p_timezone text default 'Africa/Cairo')
returns uuid language plpgsql security definer set search_path = public as $$
declare new_business uuid; new_slug text; base_slug text; n int := 1;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from public.bp_staff where user_id = auth.uid()) then
    return (select business_id from public.bp_staff where user_id = auth.uid());
  end if;
  base_slug := coalesce(nullif(trim(both '-' from lower(regexp_replace(p_name, '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'studio');
  new_slug := base_slug;
  while exists (select 1 from public.bp_businesses where slug = new_slug) loop
    n := n + 1;
    new_slug := base_slug || '-' || n;
  end loop;
  insert into public.bp_businesses (name, slug, timezone, headline, about)
    values (p_name, new_slug, coalesce(p_timezone, 'Africa/Cairo'),
            'Book your next appointment at ' || p_name,
            p_name || ' takes bookings online, around the clock.')
    returning id into new_business;
  insert into public.bp_staff (business_id, user_id, name, email, title, role, color)
    values (new_business, auth.uid(), p_owner, coalesce(auth.jwt() ->> 'email', ''), 'Owner', 'owner', '#7657E8');
  insert into public.bp_availability (business_id, staff_id, weekday, start_min, end_min)
    select new_business, s.id, d, 540, 1080
    from public.bp_staff s, generate_series(1, 5) d
    where s.user_id = auth.uid();
  insert into public.bp_services (business_id, name, description, duration_min, price, category, color, position) values
    (new_business, 'Consultation', 'A first conversation to plan what you need.', 30, 40, 'Consultation', 'lavender', 0),
    (new_business, 'Standard appointment', 'The main service you offer.', 60, 80, 'Core', 'mint', 1);
  insert into public.bp_service_staff (business_id, service_id, staff_id)
    select new_business, sv.id, s.id from public.bp_services sv, public.bp_staff s
    where sv.business_id = new_business and s.business_id = new_business;
  insert into public.bp_activity (business_id, kind, body, actor)
    values (new_business, 'business_created', 'Workspace created for ' || p_name, p_owner);
  return new_business;
end $$;

grant execute on function public.bp_create_business(text, text, text) to authenticated;

-- ------------------------------------------------- public booking page (anon)
create or replace function public.bp_public_business(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(b) - 'id' - 'created_at'
  from public.bp_businesses b
  where b.slug = p_slug and b.public_booking
$$;

create or replace function public.bp_public_catalog(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'description', s.description,
        'category', s.category, 'duration_min', s.duration_min, 'price', s.price,
        'deposit_required', s.deposit_required, 'color', s.color) order by s.position, s.name)
      from public.bp_services s join public.bp_businesses b on b.id = s.business_id
      where b.slug = p_slug and s.active and b.public_booking), '[]'::jsonb),
    'staff', coalesce((
      select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name, 'title', st.title, 'color', st.color,
        'services', (select coalesce(jsonb_agg(ss.service_id), '[]'::jsonb) from public.bp_service_staff ss where ss.staff_id = st.id))
        order by st.name)
      from public.bp_staff st join public.bp_businesses b on b.id = st.business_id
      where b.slug = p_slug and st.active and b.public_booking), '[]'::jsonb)
  )
$$;

create or replace function public.bp_public_slots(p_slug text, p_service uuid, p_staff uuid, p_from date, p_days int default 14)
returns table (slot_start timestamptz, staff_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare
  b public.bp_businesses%rowtype;
  svc public.bp_services%rowtype;
  d date;
  a record;
  step int;
  dur int;
  slot_local timestamp;
  slot_ts timestamptz;
begin
  select * into b from public.bp_businesses where slug = p_slug and public_booking;
  if not found then return; end if;
  select * into svc from public.bp_services where id = p_service and business_id = b.id and active;
  if not found then return; end if;
  step := greatest(b.slot_step_min, 5);
  dur := svc.duration_min + coalesce(svc.buffer_min, 0) + coalesce(b.buffer_min, 0);
  for d in select generate_series(p_from::timestamp, (p_from + (least(greatest(p_days,1), 60) - 1))::timestamp, interval '1 day')::date loop
    for a in
      select av.* from public.bp_availability av
      join public.bp_staff st on st.id = av.staff_id
      join public.bp_service_staff ss on ss.staff_id = st.id and ss.service_id = svc.id
      where av.business_id = b.id and st.active and av.weekday = extract(dow from d)::int
        and (p_staff is null or av.staff_id = p_staff)
    loop
      slot_local := d::timestamp + make_interval(mins => a.start_min);
      while slot_local + make_interval(mins => dur) <= d::timestamp + make_interval(mins => a.end_min) loop
        slot_ts := slot_local at time zone b.timezone;
        if slot_ts > now()
           and not exists (
             select 1 from public.bp_bookings bk
             where bk.staff_id = a.staff_id
               and bk.status in ('pending','confirmed','completed')
               and tstzrange(bk.starts_at, bk.ends_at, '[)') && tstzrange(slot_ts, slot_ts + make_interval(mins => dur), '[)')
           )
           and not exists (
             select 1 from public.bp_time_off t
             where t.staff_id = a.staff_id
               and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(slot_ts, slot_ts + make_interval(mins => dur), '[)')
           )
        then
          slot_start := slot_ts; staff_id := a.staff_id; return next;
        end if;
        slot_local := slot_local + make_interval(mins => step);
      end loop;
    end loop;
  end loop;
end $$;

create or replace function public.bp_public_book(
  p_slug text, p_service uuid, p_staff uuid, p_start timestamptz,
  p_name text, p_email text, p_phone text, p_notes text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b public.bp_businesses%rowtype;
  svc public.bp_services%rowtype;
  cust uuid;
  dur int;
  ref text;
  dep numeric;
  st text;
  new_id uuid;
  staff_name text;
begin
  select * into b from public.bp_businesses where slug = p_slug and public_booking;
  if not found then raise exception 'This booking page is not available.'; end if;
  select * into svc from public.bp_services where id = p_service and business_id = b.id and active;
  if not found then raise exception 'That service is not available.'; end if;
  if not exists (select 1 from public.bp_staff s join public.bp_service_staff ss on ss.staff_id = s.id
                 where s.id = p_staff and s.business_id = b.id and s.active and ss.service_id = svc.id) then
    raise exception 'That staff member does not offer this service.';
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'A name is required.'; end if;
  if p_start < now() then raise exception 'That time has already passed.'; end if;
  dur := svc.duration_min + coalesce(svc.buffer_min, 0) + coalesce(b.buffer_min, 0);

  select id into cust from public.bp_customers
    where business_id = b.id and (
      (p_email is not null and lower(email) = lower(p_email)) or
      (p_phone is not null and phone = p_phone))
    limit 1;
  if cust is null then
    insert into public.bp_customers (business_id, name, email, phone)
      values (b.id, trim(p_name), nullif(trim(p_email), ''), nullif(trim(p_phone), ''))
      returning id into cust;
  end if;

  dep := case when b.deposit_pct > 0 then round(svc.price * b.deposit_pct / 100.0, 2) else 0 end;
  st := case when b.auto_confirm and dep = 0 then 'confirmed' else 'pending' end;
  ref := 'BP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  begin
    insert into public.bp_bookings (business_id, reference, service_id, staff_id, customer_id, starts_at, ends_at,
                                    status, price, deposit_amount, deposit_paid, notes, source)
      values (b.id, ref, svc.id, p_staff, cust, p_start, p_start + make_interval(mins => dur),
              st, svc.price, dep, false, nullif(trim(p_notes), ''), 'public')
      returning id into new_id;
  exception when exclusion_violation then
    raise exception 'That time was just taken. Please pick another slot.';
  end;

  if dep > 0 then
    insert into public.bp_payments (business_id, booking_id, amount, kind, method, status)
      values (b.id, new_id, dep, 'deposit', 'card', 'due');
  end if;

  select name into staff_name from public.bp_staff where id = p_staff;
  insert into public.bp_activity (business_id, kind, body, booking_id, actor)
    values (b.id, 'booking_created', 'Online booking ' || ref || ' for ' || trim(p_name), new_id, trim(p_name));

  return jsonb_build_object('id', new_id, 'reference', ref, 'status', st, 'starts_at', p_start,
    'ends_at', p_start + make_interval(mins => dur), 'service', svc.name, 'staff', staff_name,
    'price', svc.price, 'deposit_amount', dep, 'currency', b.currency, 'timezone', b.timezone);
end $$;

grant execute on function public.bp_public_business(text) to anon, authenticated;
grant execute on function public.bp_public_catalog(text) to anon, authenticated;
grant execute on function public.bp_public_slots(text, uuid, uuid, date, int) to anon, authenticated;
grant execute on function public.bp_public_book(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
