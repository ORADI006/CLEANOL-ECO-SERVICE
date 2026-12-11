import { createPlot, requestSubscription, submitComplaint } from "@/actions/espaces";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Card, DataTable, Field, PageTitle, SelectField, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, dateTimeFr, money, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Mon espace | CLEANOL ECO SERVICE" };

export default async function EspaceClient() {
  const session = await requireRole(["customer"]);
  const supabase = await createClient();
  const today = todayLubumbashi();

  const [{ data: plots }, { data: subs }, { data: plans }, { data: next }, { data: history }, { data: payments }] =
    await Promise.all([
      supabase.from("plots").select("id, reference, address, neighborhood, commune, service_status").order("created_at"),
      supabase
        .from("subscriptions")
        .select("id, status, start_date, end_date, price_snapshot, currency, plans(name), plots(reference)")
        .order("created_at", { ascending: false }),
      supabase.from("plans").select("id, name, price, currency").eq("is_active", true).order("sort_order"),
      supabase
        .from("collections")
        .select("id, scheduled_date, time_slot, plots(reference)")
        .gte("scheduled_date", today)
        .in("status", ["planned", "assigned", "in_progress"])
        .order("scheduled_date")
        .limit(3),
      supabase
        .from("collections")
        .select("id, scheduled_date, status, plots(reference)")
        .in("status", ["completed", "missed"])
        .order("scheduled_date", { ascending: false })
        .limit(10),
      supabase
        .from("payments")
        .select("id, amount, currency, paid_at, payment_receipts(receipt_number)")
        .order("paid_at", { ascending: false })
        .limit(10),
    ]);

  const firstName = session.profile.full_name.split(" ")[0];
  const hasPlots = (plots ?? []).length > 0;

  return (
    <>
      <PageTitle title={`Bonjour ${firstName}`.trim()} subtitle="Vos parcelles, abonnements, collectes et paiements." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Prochaines collectes">
          <DataTable
            columns={[{ label: "Date" }, { label: "Parcelle" }]}
            rows={(next ?? []).map((c) => [dateFr(c.scheduled_date), singleRelation(c.plots)?.reference ?? "—"])}
            empty="Aucune collecte planifiée pour le moment."
          />
        </Card>
        <Card title="Mes abonnements">
          <DataTable
            columns={[{ label: "Formule" }, { label: "Parcelle" }, { label: "Échéance" }, { label: "Statut" }]}
            rows={(subs ?? []).map((s) => [
              `${singleRelation(s.plans)?.name ?? ""}, ${money(s.price_snapshot, s.currency)}/mois`,
              singleRelation(s.plots)?.reference ?? "—",
              dateFr(s.end_date),
              <Badge key="s" tone={s.status === "active" ? "good" : "warn"}>{statusLabels[s.status]}</Badge>,
            ])}
            empty="Aucun abonnement. Ajoutez une parcelle puis demandez une formule."
          />
        </Card>
        <Card title="Mes parcelles">
          <DataTable
            columns={[{ label: "Référence" }, { label: "Adresse" }]}
            rows={(plots ?? []).map((p) => [p.reference, [p.address, p.neighborhood, p.commune].filter(Boolean).join(", ")])}
            empty="Aucune parcelle enregistrée."
          />
          <h3 className="mb-3 mt-6 font-semibold">Ajouter une parcelle</h3>
          <ActionForm action={createPlot} submitLabel="Ajouter">
            <Field label="Référence (ex. Maison principale)" name="reference" />
            <Field label="Adresse" name="address" />
            <Field label="Quartier" name="neighborhood" required={false} />
            <Field label="Commune" name="commune" required={false} />
            <Field label="Instructions d'accès" name="access_instructions" required={false} />
          </ActionForm>
        </Card>
        <Card title="Demander un abonnement">
          {hasPlots ? (
            <ActionForm action={requestSubscription} submitLabel="Envoyer la demande">
              <SelectField label="Parcelle" name="plot_id" options={(plots ?? []).map((p) => ({ value: p.id, label: p.reference }))} />
              <SelectField label="Formule" name="plan_id" options={(plans ?? []).map((p) => ({ value: p.id, label: `${p.name}, ${money(p.price, p.currency)}/mois (provisoire)` }))} />
            </ActionForm>
          ) : (
            <p className="text-white/60">Ajoutez d&apos;abord une parcelle.</p>
          )}
        </Card>
        <Card title="Historique des collectes">
          <DataTable
            columns={[{ label: "Date" }, { label: "Parcelle" }, { label: "Résultat" }]}
            rows={(history ?? []).map((c) => [dateFr(c.scheduled_date), singleRelation(c.plots)?.reference ?? "—", <Badge key="s" tone={c.status === "completed" ? "good" : "bad"}>{statusLabels[c.status]}</Badge>])}
            empty="Aucune collecte passée."
          />
        </Card>
        <Card title="Mes paiements">
          <DataTable
            columns={[{ label: "Reçu" }, { label: "Montant" }, { label: "Date" }]}
            rows={(payments ?? []).map((p) => [singleRelation(p.payment_receipts)?.receipt_number ?? "—", money(p.amount, p.currency), dateTimeFr(p.paid_at)])}
            empty="Aucun paiement enregistré."
          />
        </Card>
        <Card title="Réclamation" className="lg:col-span-2">
          <ActionForm action={submitComplaint} submitLabel="Envoyer">
            <Field label="Sujet" name="subject" />
            <label className="grid gap-1.5 text-sm text-white/70">
              Description
              <textarea name="description" required rows={3} className={inputCls} />
            </label>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
