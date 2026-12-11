import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { formatTotals, monthStartLubumbashi, sumByCurrency, todayLubumbashi } from "@/lib/format";

export const metadata = { title: "Vue d'ensemble | CLEANOL ECO SERVICE" };

function Kpi({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon: IconName }) {
  return (
    <div className="rounded-[24px] glass p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-white/60">{label}</p>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/40">{hint}</p>}
    </div>
  );
}

export default async function AdminHome() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const supabase = await createClient();
  const today = todayLubumbashi();
  const monthStart = monthStartLubumbashi();
  const count = { count: "exact" as const, head: true };

  const [clients, subs, pendingSubs, todayColl, doneToday, late, vehicles, payments, expenses, sales] =
    await Promise.all([
      supabase.from("profiles").select("id", count).eq("role", "customer").eq("is_active", true),
      supabase.from("subscriptions").select("id", count).eq("status", "active"),
      supabase.from("subscriptions").select("id", count).eq("status", "pending"),
      supabase.from("collections").select("id", count).eq("scheduled_date", today),
      supabase.from("collections").select("id", count).eq("scheduled_date", today).eq("status", "completed"),
      supabase
        .from("collections")
        .select("id", count)
        .lt("scheduled_date", today)
        .in("status", ["planned", "assigned", "in_progress"]),
      supabase.from("vehicles").select("id", count).eq("status", "available"),
      supabase.from("payments").select("amount, currency").gte("paid_at", monthStart),
      supabase.from("expenses").select("amount, currency").gte("spent_on", monthStart),
      supabase.from("recycling_sales").select("quantity, total, currency").gte("sold_on", monthStart),
    ]);

  const received = formatTotals(sumByCurrency(payments.data ?? []));
  const spent = formatTotals(sumByCurrency(expenses.data ?? []));
  const recycled = (sales.data ?? []).reduce((n, s) => n + Number(s.quantity), 0);

  return (
    <>
      <PageTitle
        title={`Bonjour ${session.profile.full_name.split(" ")[0] || ""}`.trim()}
        subtitle="Indicateurs calculés en direct à partir de la base de données."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi icon="clients" label="Clients actifs" value={clients.count ?? 0} />
        <Kpi icon="subscriptions" label="Abonnements actifs" value={subs.count ?? 0} />
        <Kpi icon="clock" label="Abonnements en attente" value={pendingSubs.count ?? 0} hint="À valider et à encaisser" />
        <Kpi icon="calendar" label="Collectes prévues aujourd'hui" value={todayColl.count ?? 0} />
        <Kpi icon="check" label="Collectes terminées aujourd'hui" value={doneToday.count ?? 0} />
        <Kpi icon="alert" label="Collectes en retard" value={late.count ?? 0} hint="Date dépassée, non terminées" />
        <Kpi icon="payments" label="Paiements reçus (mois)" value={received} hint="Par devise, sans conversion" />
        <Kpi icon="expenses" label="Dépenses (mois)" value={spent} hint="Par devise, sans conversion" />
        <Kpi icon="truck" label="Tricycles disponibles" value={vehicles.count ?? 0} />
        <Kpi icon="recycling" label="Matières vendues (mois)" value={`${recycled} kg/t`} hint="Quantités vendues, unités à harmoniser" />
      </div>
      <Card title="Prochaines étapes" className="mt-6">
        <p className="text-white/70">
          Les tournées, les rapports exportables et les paramètres ne sont pas encore disponibles. Les modules de
          cette navigation sont reliés à la base de données.
        </p>
      </Card>
    </>
  );
}
