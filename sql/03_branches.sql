-- Branches: one row per location. Staff belong to a branch; bookings inherit it.
set search_path = public, extensions;

create table if not exists public.bp_branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.bp_businesses(id) on delete cascade,
  name text not null,
  address text,
  phone text,
  timezone text,
  notes text,
  active boolean not null default true,
  created_at timestamptz default now()
);

alter table public.bp_staff add column if not exists branch_id uuid references public.bp_branches(id) on delete set null;
alter table public.bp_bookings add column if not exists branch_id uuid references public.bp_branches(id) on delete set null;

alter table public.bp_branches enable row level security;

drop policy if exists bp_branches_read on public.bp_branches;
create policy bp_branches_read on public.bp_branches for select to authenticated
  using (business_id = public.bp_current_business());
drop policy if exists bp_branches_write on public.bp_branches;
create policy bp_branches_write on public.bp_branches for all to authenticated
  using (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'))
  with check (business_id = public.bp_current_business() and public.bp_current_role() in ('owner','manager'));

grant select, insert, update, delete on public.bp_branches to authenticated;

-- Glow Studio runs two rooms; Northside runs one.
do $$
declare b uuid; b2 uuid; maadi uuid; zamalek uuid;
begin
  select id into b from public.bp_businesses where slug = 'glow-studio';
  if b is not null and not exists (select 1 from public.bp_branches where business_id = b) then
    insert into public.bp_branches (business_id, name, address, phone, timezone, notes)
      values (b, 'Maadi', '14 Road 9, Maadi, Cairo', '+20 100 555 0142', 'Africa/Cairo', 'Four chairs, colour bar and the skin room.')
      returning id into maadi;
    insert into public.bp_branches (business_id, name, address, phone, timezone, notes)
      values (b, 'Zamalek', '12 Brazil Street, Zamalek, Cairo', '+20 100 555 0177', 'Africa/Cairo', 'Two chairs, evenings only on Thursdays.')
      returning id into zamalek;
    update public.bp_staff set branch_id = maadi where business_id = b and name in ('Layla Hassan','Nour Adel');
    update public.bp_staff set branch_id = zamalek where business_id = b and name in ('Omar Farouk','Yara Kamal');
    update public.bp_bookings bk set branch_id = st.branch_id
      from public.bp_staff st where st.id = bk.staff_id and bk.business_id = b;
  end if;

  select id into b2 from public.bp_businesses where slug = 'northside-barbers';
  if b2 is not null and not exists (select 1 from public.bp_branches where business_id = b2) then
    insert into public.bp_branches (business_id, name, address, phone, timezone)
      values (b2, 'Zamalek', '3 Brazil Street, Zamalek, Cairo', '+20 100 777 1234', 'Africa/Cairo')
      returning id into maadi;
    update public.bp_staff set branch_id = maadi where business_id = b2;
    update public.bp_bookings bk set branch_id = st.branch_id from public.bp_staff st where st.id = bk.staff_id and bk.business_id = b2;
  end if;
end $$;

select b.slug, (select count(*) from public.bp_branches br where br.business_id = b.id) as branches,
       (select count(*) from public.bp_staff s where s.business_id = b.id and s.branch_id is not null) as staff_assigned
from public.bp_businesses b order by b.slug;
