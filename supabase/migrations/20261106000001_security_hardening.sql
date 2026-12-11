-- CLEANOL ECO SERVICE: durcissement des droits sur les abonnements,
-- les preuves de collecte et les mises a jour effectuees par les agents.
-- Migration additive: ne modifie ni ne supprime les donnees existantes.

-- Un client ne peut demander un abonnement que pour une parcelle qui lui appartient,
-- avec une formule active et un prix/devise correspondant a la formule en base.
create or replace function public.can_customer_request_subscription(
  p_customer uuid,
  p_plot uuid,
  p_plan uuid,
  p_price numeric,
  p_currency text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.plots p
    join public.plans pl on pl.id = p_plan
    where p.id = p_plot
      and p.owner_id = p_customer
      and pl.is_active = true
      and pl.price = p_price
      and pl.currency = p_currency
  );
$$;

revoke all on function public.can_customer_request_subscription(uuid, uuid, uuid, numeric, text) from public;
grant execute on function public.can_customer_request_subscription(uuid, uuid, uuid, numeric, text) to authenticated;

drop policy if exists subs_insert_customer on public.subscriptions;
create policy subs_insert_customer on public.subscriptions
for insert to authenticated
with check (
  customer_id = (select auth.uid())
  and status = 'pending'
  and public.can_customer_request_subscription(customer_id, plot_id, plan_id, price_snapshot, currency)
);

-- Les objets du bucket privé sont ranges dans un dossier dont le nom est l'UUID
-- de la collecte: <collection_uuid>/<nom_fichier>.
-- Un agent ne peut lire/ajouter que les preuves d'une collecte qui lui est affectee.
drop policy if exists proofs_storage_select on storage.objects;
create policy proofs_storage_select on storage.objects
for select to authenticated
using (
  bucket_id = 'collection-proofs'
  and (
    public.is_role('admin','manager')
    or (
      public.is_role('agent')
      and exists (
        select 1 from public.collections c
        where c.id::text = (storage.foldername(name))[1]
          and c.agent_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists proofs_storage_insert on storage.objects;
create policy proofs_storage_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'collection-proofs'
  and (
    public.is_role('admin','manager')
    or (
      public.is_role('agent')
      and exists (
        select 1 from public.collections c
        where c.id::text = (storage.foldername(name))[1]
          and c.agent_id = (select auth.uid())
      )
    )
  )
);

-- Renforce le garde-fou existant: l'agent ne peut modifier que le statut,
-- les horodatages de terrain et les notes/resultats de sa propre collecte.
create or replace function public.restrict_agent_collection_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_role('agent') then
    if new.customer_id is distinct from old.customer_id
      or new.plot_id is distinct from old.plot_id
      or new.subscription_id is distinct from old.subscription_id
      or new.scheduled_date is distinct from old.scheduled_date
      or new.time_slot is distinct from old.time_slot
      or new.reason is distinct from old.reason
      or new.agent_id is distinct from old.agent_id
      or new.vehicle_id is distinct from old.vehicle_id
      or new.route_id is distinct from old.route_id
      or new.proof_required is distinct from old.proof_required
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Un agent ne peut pas modifier la planification ou l''affectation';
    end if;

    if old.status not in ('assigned','in_progress')
      or new.status not in ('in_progress','completed','missed') then
      raise exception 'Transition de statut non autorisee pour un agent';
    end if;

    if new.status = 'in_progress' then
      if new.completed_at is distinct from old.completed_at
        or new.failure_reason is distinct from old.failure_reason then
        raise exception 'Champs incompatibles avec le demarrage de la collecte';
      end if;
    elsif new.status = 'completed' then
      if new.started_at is null or new.completed_at is null
        or new.failure_reason is distinct from old.failure_reason then
        raise exception 'Une collecte terminee doit avoir ses horodatages';
      end if;
    elsif new.status = 'missed' then
      if new.failure_reason is null or btrim(new.failure_reason) = ''
        or new.completed_at is distinct from old.completed_at then
        raise exception 'Le motif de collecte manquee est obligatoire';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Index utile pour verifier rapidement l'affectation des collectes.
create index if not exists collections_agent_proof_lookup
on public.collections (id, agent_id);

-- Protection contre l'auto-attribution de privileges dans son propre profil.
create or replace function public.prevent_self_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() = old.id and not public.is_role('admin') then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'Un utilisateur ne peut pas modifier son propre role ou son statut';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_privilege_guard on public.profiles;
create trigger trg_profiles_privilege_guard
before update on public.profiles
for each row execute function public.prevent_self_privilege_escalation();

-- Verifie que la collecte correspond bien au proprietaire de la parcelle,
-- a son abonnement eventuel et a un agent ayant le bon role.
create or replace function public.validate_collection_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_sub_customer uuid;
  v_sub_plot uuid;
  v_agent_role text;
  v_agent_active boolean;
begin
  select p.owner_id into v_owner
  from public.plots p where p.id = new.plot_id;

  if v_owner is null or v_owner is distinct from new.customer_id then
    raise exception 'Le client doit etre le proprietaire de la parcelle selectionnee';
  end if;

  if new.subscription_id is not null then
    select s.customer_id, s.plot_id into v_sub_customer, v_sub_plot
    from public.subscriptions s where s.id = new.subscription_id;

    if v_sub_customer is distinct from new.customer_id
      or v_sub_plot is distinct from new.plot_id then
      raise exception 'L''abonnement ne correspond pas au client et a la parcelle';
    end if;
  end if;

  if new.agent_id is not null then
    select p.role, p.is_active into v_agent_role, v_agent_active
    from public.profiles p where p.id = new.agent_id;

    if v_agent_role is distinct from 'agent' or v_agent_active is distinct from true then
      raise exception 'Seul un agent actif peut etre affecte a une collecte';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_collection_assignment on public.collections;
create trigger trg_validate_collection_assignment
before insert or update of customer_id, plot_id, subscription_id, agent_id
on public.collections
for each row execute function public.validate_collection_assignment();

-- Une reclamation ne peut citer que les parcelles/collectes du client qui l'envoie.
drop policy if exists complaints_insert on public.complaints;
create policy complaints_insert on public.complaints
for insert to authenticated
with check (
  customer_id = (select auth.uid())
  and status = 'open'
  and (
    plot_id is null
    or exists (
      select 1 from public.plots p
      where p.id = plot_id and p.owner_id = (select auth.uid())
    )
  )
  and (
    collection_id is null
    or exists (
      select 1 from public.collections c
      where c.id = collection_id and c.customer_id = (select auth.uid())
    )
  )
);
