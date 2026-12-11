-- OL ECO SERVICE : migration 0001, schéma, fonctions et déclencheurs
-- Fuseau métier : Africa/Lubumbashi (tout est stocké en timestamptz UTC)

create type public.app_role as enum ('admin', 'manager', 'agent', 'accountant', 'customer');

-- ========== Utilitaires ==========
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ========== Profils ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role public.app_role not null default 'customer',
  is_active boolean not null default true,
  notify_prefs jsonb not null default '{"in_app": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Fonctions de rôle (SECURITY DEFINER pour éviter la récursion RLS)
create function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create function public.is_role(variadic roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_app_role() = any(roles), false)
$$;

-- Toute nouvelle inscription devient TOUJOURS "customer" (le rôle du navigateur est ignoré)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone', 'customer');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seul un admin (ou le service serveur, auth.uid() nul) peut changer rôle / activation
create function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not public.is_role('admin') then
    raise exception 'Modification du rôle ou du statut non autorisée';
  end if;
  return new;
end $$;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ========== Parcelles ==========
create table public.plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  reference text not null,
  address text not null,
  neighborhood text,
  commune text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  access_instructions text,
  plot_type text not null default 'household' check (plot_type in ('household','business','other')),
  service_status text not null default 'pending' check (service_status in ('pending','served','not_served')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, reference)
);
create trigger trg_plots_updated before update on public.plots
  for each row execute function public.set_updated_at();

create table public.plot_access (
  plot_id uuid not null references public.plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (plot_id, user_id)
);

-- ========== Formules et abonnements ==========
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'USD' check (currency in ('USD','CDF')),
  frequency_label text,
  collections_per_month int check (collections_per_month > 0),
  included_services text[] not null default '{}',
  limits text,
  renewal_terms text,
  cancellation_terms text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_plans_updated before update on public.plans
  for each row execute function public.set_updated_at();

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  plot_id uuid not null references public.plots(id) on delete restrict,
  plan_id uuid not null references public.plans(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','active','suspended','expired','cancelled')),
  start_date date,
  end_date date,
  price_snapshot numeric(12,2) not null check (price_snapshot >= 0),
  currency text not null check (currency in ('USD','CDF')),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  grace_days int not null default 0 check (grace_days >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index on public.subscriptions (customer_id);
create index on public.subscriptions (status, end_date);
create trigger trg_subscriptions_updated before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  event_type text not null,
  old_status text,
  new_status text,
  actor_id uuid,
  note text,
  created_at timestamptz not null default now()
);

create function public.log_subscription_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.subscription_events (subscription_id, event_type, new_status, actor_id)
    values (new.id, 'created', new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.subscription_events (subscription_id, event_type, old_status, new_status, actor_id)
    values (new.id, 'status_changed', old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger trg_subscription_events after insert or update on public.subscriptions
  for each row execute function public.log_subscription_event();

-- ========== Paiements (source de vérité des encaissements, immuables) ==========
create sequence public.receipt_seq;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','CDF')),
  method text not null check (method in ('cash','mobile_money','bank','other')),
  transaction_ref text,
  paid_at timestamptz not null default now(),
  notes text,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.payments (customer_id);
create index on public.payments (subscription_id);
-- Empêche le double comptage d'une même transaction
create unique index payments_unique_ref on public.payments (method, transaction_ref)
  where transaction_ref is not null;

create function public.block_payment_changes() returns trigger
language plpgsql as $$
begin
  raise exception 'Les paiements sont immuables : utilisez un remboursement ou une écriture de correction';
end $$;
create trigger trg_payments_immutable before update or delete on public.payments
  for each row execute function public.block_payment_changes();

create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  receipt_number text not null unique,
  issued_at timestamptz not null default now()
);

create function public.create_receipt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.payment_receipts (payment_id, receipt_number)
  values (new.id, 'REC-' || to_char(now() at time zone 'Africa/Lubumbashi', 'YYYY')
          || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0'));
  return new;
end $$;
create trigger trg_payments_receipt after insert on public.payments
  for each row execute function public.create_receipt();

create table public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','CDF')),
  reason text not null,
  refunded_at timestamptz not null default now(),
  recorded_by uuid references public.profiles(id)
);

-- Pour une future intégration de paiement mobile (idempotence)
create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  processed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ========== Flotte ==========
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                -- référence interne (TR-001...), pas une immatriculation
  brand text,
  model text,
  chassis_number text,
  plate text,
  capacity_kg numeric(10,2),
  acquired_on date,
  status text not null default 'available' check (status in ('available','on_route','maintenance','immobilized')),
  mileage_km numeric(12,1),
  responsible_agent_id uuid references public.profiles(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_vehicles_updated before update on public.vehicles
  for each row execute function public.set_updated_at();

create table public.vehicle_maintenance (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  kind text not null check (kind in ('maintenance','breakdown','part_replacement')),
  description text not null,
  parts text,
  cost numeric(12,2) check (cost >= 0),
  currency text check (currency in ('USD','CDF')),
  performed_on date not null default current_date,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  liters numeric(8,2) not null check (liters > 0),
  cost numeric(12,2) check (cost >= 0),
  currency text check (currency in ('USD','CDF')),
  odometer_km numeric(12,1),
  filled_on date not null default current_date,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ========== Tournées et collectes ==========
create table public.routes (
  id uuid primary key default gen_random_uuid(),
  route_date date not null,
  zone text,
  vehicle_id uuid references public.vehicles(id),
  agent_id uuid references public.profiles(id),
  status text not null default 'planned' check (status in ('planned','in_progress','done','cancelled')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Un tricycle ne peut pas être sur deux tournées le même jour (hypothèse V1)
create unique index routes_vehicle_day on public.routes (vehicle_id, route_date)
  where vehicle_id is not null and status <> 'cancelled';
create trigger trg_routes_updated before update on public.routes
  for each row execute function public.set_updated_at();

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  plot_id uuid not null references public.plots(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  scheduled_date date not null,
  time_slot text check (time_slot in ('morning','afternoon','evening')),
  reason text not null default 'scheduled' check (reason in ('scheduled','one_off','retry')),
  agent_id uuid references public.profiles(id),
  vehicle_id uuid references public.vehicles(id),
  route_id uuid references public.routes(id) on delete set null,
  status text not null default 'planned'
    check (status in ('planned','assigned','in_progress','completed','missed','postponed','cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  field_notes text,
  failure_reason text,
  proof_required boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Évite les doublons lors de la génération des collectes récurrentes
create unique index collections_no_duplicate on public.collections
  (plot_id, scheduled_date, (coalesce(time_slot, 'any')), reason)
  where status <> 'cancelled';
create index on public.collections (scheduled_date, status);
create index on public.collections (agent_id, scheduled_date);
create trigger trg_collections_updated before update on public.collections
  for each row execute function public.set_updated_at();

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  collection_id uuid not null unique references public.collections(id) on delete cascade,
  stop_order int not null check (stop_order > 0),
  unique (route_id, stop_order)
);

create table public.collection_proofs (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete cascade,
  storage_path text not null,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Un véhicule en maintenance ou immobilisé ne peut pas être affecté
create function public.check_vehicle_available() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if new.vehicle_id is not null
     and (tg_op = 'INSERT' or new.vehicle_id is distinct from old.vehicle_id) then
    select status into v_status from public.vehicles where id = new.vehicle_id;
    if v_status in ('maintenance', 'immobilized') then
      raise exception 'Ce tricycle est indisponible (%), affectation impossible', v_status;
    end if;
  end if;
  return new;
end $$;
create trigger trg_routes_vehicle before insert or update on public.routes
  for each row execute function public.check_vehicle_available();
create trigger trg_collections_vehicle before insert or update on public.collections
  for each row execute function public.check_vehicle_available();

-- Un agent ne peut modifier que l'état et les notes de terrain de ses collectes
create function public.restrict_agent_collection_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_role('agent') then
    if new.customer_id is distinct from old.customer_id
       or new.plot_id is distinct from old.plot_id
       or new.agent_id is distinct from old.agent_id
       or new.vehicle_id is distinct from old.vehicle_id
       or new.route_id is distinct from old.route_id
       or new.scheduled_date is distinct from old.scheduled_date
       or new.subscription_id is distinct from old.subscription_id then
      raise exception 'Un agent ne peut pas modifier l''affectation ni la planification';
    end if;
    if new.status not in ('in_progress','completed','missed') then
      raise exception 'Statut non autorisé pour un agent';
    end if;
  end if;
  return new;
end $$;
create trigger trg_collections_agent_guard before update on public.collections
  for each row execute function public.restrict_agent_collection_update();

-- ========== Recyclage ==========
create table public.recyclable_batches (
  id uuid primary key default gen_random_uuid(),
  material text not null,
  is_hazardous boolean not null default false,
  collected_on date not null default current_date,
  quantity numeric(12,2) not null check (quantity > 0),
  unit text not null default 'kg' check (unit in ('kg','t')),
  origin text,
  agent_id uuid references public.profiles(id),
  destination text,
  status text not null default 'collected' check (status in ('collected','sorted','sold','discarded')),
  sorting_cost numeric(12,2) check (sorting_cost >= 0),
  transport_cost numeric(12,2) check (transport_cost >= 0),
  currency text check (currency in ('USD','CDF')),
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  -- une matière dangereuse n'est jamais comptée comme recyclée/vendue ici
  check (not (is_hazardous and status in ('sorted','sold')))
);

create table public.recycling_sales (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.recyclable_batches(id) on delete restrict,
  buyer text,
  quantity numeric(12,2) not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  total numeric(14,2) generated always as (quantity * unit_price) stored,
  currency text not null check (currency in ('USD','CDF')),
  sold_on date not null default current_date,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ========== Dépenses ==========
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.expense_categories(id),
  vehicle_id uuid references public.vehicles(id),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','CDF')),
  spent_on date not null default current_date,
  description text,
  reference text,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.expenses (spent_on);

-- ========== Communication ==========
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, read_at);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  plot_id uuid references public.plots(id) on delete set null,
  collection_id uuid references public.collections(id) on delete set null,
  subject text not null,
  description text not null,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  assigned_to uuid references public.profiles(id),
  resolution text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_complaints_updated before update on public.complaints
  for each row execute function public.set_updated_at();

create table public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id uuid references public.profiles(id),
  message text not null,
  created_at timestamptz not null default now()
);

-- ========== Administration ==========
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  action text not null,
  actor_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (table_name, created_at desc);

create function public.log_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rec jsonb;
begin
  if tg_op = 'DELETE' then rec := to_jsonb(old); else rec := to_jsonb(new); end if;
  insert into public.audit_logs (table_name, record_id, action, actor_id, old_data, new_data)
  values (tg_table_name, rec->>'id', tg_op, auth.uid(),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger audit_profiles after insert or update or delete on public.profiles
  for each row execute function public.log_audit();
create trigger audit_plans after insert or update or delete on public.plans
  for each row execute function public.log_audit();
create trigger audit_subscriptions after insert or update or delete on public.subscriptions
  for each row execute function public.log_audit();
create trigger audit_payments after insert on public.payments
  for each row execute function public.log_audit();
create trigger audit_refunds after insert on public.payment_refunds
  for each row execute function public.log_audit();
create trigger audit_collections after insert or update or delete on public.collections
  for each row execute function public.log_audit();
create trigger audit_vehicles after insert or update or delete on public.vehicles
  for each row execute function public.log_audit();
create trigger audit_expenses after insert or update or delete on public.expenses
  for each row execute function public.log_audit();
