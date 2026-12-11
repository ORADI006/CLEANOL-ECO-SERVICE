import { activateSubscription, setSubscriptionStatus } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, money, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Abonnements | CLEANOL ECO SERVICE" };

const tone = (s: string) =>
  s === "active" ? "good" : s === "pending" ? "warn" : s === "suspended" ? "warn" : "bad";

export default async function AbonnementsPage() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canEdit = session.profile.role !== "accountant";
  const supabase = await createClient();
  const [{ data: subs }, { data: balances }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, status, start_date, end_date, price_snapshot, currency, discount_amount, plans(name), profiles(full_name), plots(reference, address)")
      .order("created_at", { ascending: false }),
    supabase.from("v_subscription_balance").select("subscription_id, amount_due, amount_paid_net"),
  ]);
  const bal = new Map((balances ?? []).map((b) => [b.subscription_id, b]));
  const today = todayLubumbashi();

  return (
    <>
      <PageTitle title="Abonnements" subtitle="Une activation n'est jamais automatique : le gestionnaire fixe les dates." />
      <Card>
        <DataTable
          columns={[{ label: "Client" }, { label: "Formule" }, { label: "Parcelle" }, { label: "Période" }, { label: "Solde" }, { label: "Statut" }, ...(canEdit ? [{ label: "Actions" }] : [])]}
          rows={(subs ?? []).map((s) => {
            const b = bal.get(s.id);
            const balance = b ? Number(b.amount_due) - Number(b.amount_paid_net) : 0;
            return [
              singleRelation(s.profiles)?.full_name ?? "—",
              singleRelation(s.plans)?.name ?? "—",
              singleRelation(s.plots)?.reference ?? "—",
              `${dateFr(s.start_date)} → ${dateFr(s.end_date)}`,
              <span key="b" className={balance > 0 ? "text-orange-300" : "text-brand"}>
                {balance > 0 ? `Reste ${money(balance, s.currency)}` : "Soldé"}
              </span>,
              <Badge key="st" tone={tone(s.status)}>{statusLabels[s.status]}</Badge>,
              ...(canEdit
                ? [
                    s.status === "active" ? (
                      <form key="a" action={setSubscriptionStatus} className="flex gap-2">
                        <input type="hidden" name="id" value={s.id} />
                        <button name="status" value="suspended" className="rounded-full bg-white/10 px-3 py-1 text-xs">Suspendre</button>
                        <button name="status" value="cancelled" className="rounded-full bg-red-500/20 px-3 py-1 text-xs text-red-300">Résilier</button>
                      </form>
                    ) : s.status === "cancelled" ? (
                      "—"
                    ) : (
                      <ActionForm key="a" action={activateSubscription} submitLabel="Activer" className="grid gap-2">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="date" name="start_date" defaultValue={today} required className="rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-xs" />
                        <input type="date" name="end_date" required className="rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-xs" />
                      </ActionForm>
                    ),
                  ]
                : []),
            ];
          })}
          empty="Aucun abonnement. Les clients en demandent depuis leur espace."
        />
      </Card>
    </>
  );
}
