-- OL ECO SERVICE : migration 0002, sécurité (RLS), vues, données initiales
-- Principe : tout est refusé par défaut ; chaque table reçoit des politiques explicites.

alter table public.profiles enable row level security;
alter table public.plots enable row level security;
alter table public.plot_access enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_events enable row level security;
alter table public.payments enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.payment_webhook_events enable row level security; -- aucune politique : service serveur uniquement
alter table public.vehicles enable row level security;
alter table public.vehicle_maintenance enable row level security;
alter table public.fuel_logs enable row level security;
alter table public.routes enable row level security;
alter table public.route_stops enable row level security;
alter table public.collections enable row level security;
alter table public.collection_proofs enable row level security;
alter table public.recyclable_batches enable row level security;
alter table public.recycling_sales enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.notifications enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Fonction utilitaire : l'utilisateur voit-il cette parcelle ?
create function public.can_see_plot(p_plot uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.plots p where p.id = p_plot and p.owner_id = auth.uid())
      or exists (select 1 from public.plot_access a where a.plot_id = p_plot and a.user_id = auth.uid())
      or public.is_role('admin','manager')
      or exists (select 1 from public.collections c where c.plot_id = p_plot and c.agent_id = auth.uid())
$$;

-- ===== profiles =====
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.is_role('admin','manager','accountant')
  or (public.is_role('agent') and exists (
        select 1 from public.collections c where c.customer_id = profiles.id and c.agent_id = auth.uid()))
);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.is_role('admin')) with check (public.is_role('admin'));

-- ===== plots =====
create policy plots_select on public.plots for select to authenticated using (public.can_see_plot(id));
create policy plots_insert on public.plots for insert to authenticated
  with check (owner_id = auth.uid() or public.is_role('admin','manager'));
create policy plots_update on public.plots for update to authenticated
  using (owner_id = auth.uid() or public.is_role('admin','manager'))
  with check (owner_id = auth.uid() or public.is_role('admin','manager'));
create policy plots_delete on public.plots for delete to authenticated using (public.is_role('admin'));

create policy plot_access_select on public.plot_access for select to authenticated
  using (user_id = auth.uid() or public.can_see_plot(plot_id));
create policy plot_access_write on public.plot_access for all to authenticated
  using (public.is_role('admin','manager') or exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()))
  with check (public.is_role('admin','manager') or exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid()));

-- ===== plans (les formules actives sont publiques : page Tarifs) =====
create policy plans_select_public on public.plans for select to anon, authenticated using (is_active);
create policy plans_select_staff on public.plans for select to authenticated using (public.is_role('admin','manager','accountant'));
create policy plans_write on public.plans for all to authenticated
  using (public.is_role('admin')) with check (public.is_role('admin'));

-- ===== subscriptions =====
create policy subs_select on public.subscriptions for select to authenticated
  using (customer_id = auth.uid() or public.is_role('admin','manager','accountant'));
create policy subs_insert_customer on public.subscriptions for insert to authenticated
  with check (customer_id = auth.uid() and status = 'pending');
create policy subs_insert_staff on public.subscriptions for insert to authenticated
  with check (public.is_role('admin','manager'));
create policy subs_update_staff on public.subscriptions for update to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));

create policy sub_events_select on public.subscription_events for select to authenticated using (
  public.is_role('admin','manager','accountant')
  or exists (select 1 from public.subscriptions s where s.id = subscription_id and s.customer_id = auth.uid())
);

-- ===== payments (saisie : admin, manager, comptable ; jamais modifiables) =====
create policy payments_select on public.payments for select to authenticated
  using (customer_id = auth.uid() or public.is_role('admin','manager','accountant'));
create policy payments_insert on public.payments for insert to authenticated
  with check (public.is_role('admin','manager','accountant') and recorded_by = auth.uid());

create policy receipts_select on public.payment_receipts for select to authenticated using (
  public.is_role('admin','manager','accountant')
  or exists (select 1 from public.payments p where p.id = payment_id and p.customer_id = auth.uid())
);
create policy refunds_select on public.payment_refunds for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy refunds_insert on public.payment_refunds for insert to authenticated
  with check (public.is_role('admin','accountant') and recorded_by = auth.uid());

-- ===== flotte =====
create policy vehicles_select on public.vehicles for select to authenticated
  using (public.is_role('admin','manager','accountant','agent'));
create policy vehicles_write on public.vehicles for all to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy maint_select on public.vehicle_maintenance for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy maint_write on public.vehicle_maintenance for all to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy fuel_select on public.fuel_logs for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy fuel_write on public.fuel_logs for all to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));

-- ===== tournées et collectes =====
create policy routes_select on public.routes for select to authenticated
  using (public.is_role('admin','manager') or agent_id = auth.uid());
create policy routes_write on public.routes for all to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy stops_select on public.route_stops for select to authenticated using (
  public.is_role('admin','manager')
  or exists (select 1 from public.routes r where r.id = route_id and r.agent_id = auth.uid())
);
create policy stops_write on public.route_stops for all to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));

create policy collections_select on public.collections for select to authenticated
  using (customer_id = auth.uid() or agent_id = auth.uid() or public.is_role('admin','manager'));
create policy collections_insert on public.collections for insert to authenticated
  with check (public.is_role('admin','manager'));
create policy collections_update_staff on public.collections for update to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy collections_update_agent on public.collections for update to authenticated
  using (public.is_role('agent') and agent_id = auth.uid())
  with check (public.is_role('agent') and agent_id = auth.uid());

create policy proofs_select on public.collection_proofs for select to authenticated using (
  public.is_role('admin','manager')
  or exists (select 1 from public.collections c where c.id = collection_id and c.agent_id = auth.uid())
);
create policy proofs_insert on public.collection_proofs for insert to authenticated with check (
  uploaded_by = auth.uid() and (public.is_role('admin','manager')
  or exists (select 1 from public.collections c where c.id = collection_id and c.agent_id = auth.uid()))
);

-- ===== recyclage =====
create policy batches_select on public.recyclable_batches for select to authenticated
  using (public.is_role('admin','manager','accountant') or recorded_by = auth.uid());
create policy batches_insert on public.recyclable_batches for insert to authenticated
  with check (public.is_role('admin','manager','agent') and recorded_by = auth.uid());
create policy batches_update on public.recyclable_batches for update to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy rsales_select on public.recycling_sales for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy rsales_write on public.recycling_sales for insert to authenticated
  with check (public.is_role('admin','manager','accountant') and recorded_by = auth.uid());

-- ===== dépenses =====
create policy expcat_select on public.expense_categories for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy expcat_write on public.expense_categories for all to authenticated
  using (public.is_role('admin')) with check (public.is_role('admin'));
create policy expenses_select on public.expenses for select to authenticated
  using (public.is_role('admin','manager','accountant'));
create policy expenses_write on public.expenses for all to authenticated
  using (public.is_role('admin','accountant')) with check (public.is_role('admin','accountant'));

-- ===== notifications, réclamations =====
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_insert on public.notifications for insert to authenticated
  with check (public.is_role('admin','manager'));

create policy complaints_select on public.complaints for select to authenticated
  using (customer_id = auth.uid() or public.is_role('admin','manager'));
create policy complaints_insert on public.complaints for insert to authenticated
  with check (customer_id = auth.uid() and status = 'open');
create policy complaints_update on public.complaints for update to authenticated
  using (public.is_role('admin','manager')) with check (public.is_role('admin','manager'));
create policy cupdates_select on public.complaint_updates for select to authenticated using (
  public.is_role('admin','manager')
  or exists (select 1 from public.complaints c where c.id = complaint_id and c.customer_id = auth.uid())
);
create policy cupdates_insert on public.complaint_updates for insert to authenticated with check (
  author_id = auth.uid() and (public.is_role('admin','manager')
  or exists (select 1 from public.complaints c where c.id = complaint_id and c.customer_id = auth.uid()))
);

-- ===== administration =====
create policy settings_select on public.app_settings for select to authenticated
  using (public.is_role('admin','manager'));
create policy settings_write on public.app_settings for all to authenticated
  using (public.is_role('admin')) with check (public.is_role('admin'));
create policy audit_select on public.audit_logs for select to authenticated using (public.is_role('admin'));

-- ===== Vues de rapport (respectent les droits de l'utilisateur) =====
create view public.v_subscription_balance with (security_invoker = true) as
select s.id as subscription_id, s.customer_id, s.currency,
       (s.price_snapshot - s.discount_amount) as amount_due,
       coalesce((select sum(p.amount) from public.payments p where p.subscription_id = s.id), 0)
         - coalesce((select sum(r.amount) from public.payment_refunds r
                     join public.payments p2 on p2.id = r.payment_id where p2.subscription_id = s.id), 0) as amount_paid_net
from public.subscriptions s;

-- ===== Stockage des preuves de collecte (privé) =====
insert into storage.buckets (id, name, public) values ('collection-proofs', 'collection-proofs', false)
on conflict (id) do nothing;
create policy proofs_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'collection-proofs' and public.is_role('admin','manager','agent'));
create policy proofs_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'collection-proofs' and public.is_role('admin','manager','agent'));

-- ===== Données initiales (références internes, modifiables depuis l'administration) =====
insert into public.vehicles (code, notes) values
  ('TR-001', 'Référence interne, pas une immatriculation'),
  ('TR-002', 'Référence interne, pas une immatriculation'),
  ('TR-003', 'Référence interne, pas une immatriculation')
on conflict (code) do nothing;

insert into public.plans (name, description, price, currency, sort_order, renewal_terms, cancellation_terms) values
  ('Essentielle', 'Tarif provisoire, à valider', 10, 'USD', 1, 'À définir', 'À définir'),
  ('Standard', 'Tarif provisoire, à valider', 18, 'USD', 2, 'À définir', 'À définir'),
  ('Premium', 'Tarif provisoire, à valider', 30, 'USD', 3, 'À définir', 'À définir')
on conflict (name) do nothing;

insert into public.expense_categories (name) values
  ('Carburant'), ('Salaires et rémunérations'), ('Maintenance'), ('Transport complémentaire'),
  ('Fournitures'), ('Location'), ('Communication'), ('Dépenses administratives'), ('Autres charges')
on conflict (name) do nothing;

insert into public.app_settings (key, value) values
  ('business_timezone', '"Africa/Lubumbashi"'),
  ('accepted_currencies', '["USD","CDF"]')
on conflict (key) do nothing;
