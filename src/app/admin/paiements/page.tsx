import { recordPayment } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Card, DataTable, Field, PageTitle, SelectField } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateTimeFr, money } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Paiements | CLEANOL ECO SERVICE" };

const methods = [
  { value: "cash", label: "Espèces" },
  { value: "mobile_money", label: "Mobile money" },
  { value: "bank", label: "Banque" },
  { value: "other", label: "Autre" },
];
const methodLabel = Object.fromEntries(methods.map((m) => [m.value, m.label]));

export default async function PaiementsPage() {
  await requireRole(["admin", "manager", "accountant"]);
  const supabase = await createClient();
  const [{ data: payments }, { data: subs }] = await Promise.all([
    supabase
      .from("payments")
      .select("id, amount, currency, method, transaction_ref, paid_at, profiles!payments_customer_id_fkey(full_name), payment_receipts(receipt_number)")
      .order("paid_at", { ascending: false })
      .limit(100),
    supabase
      .from("subscriptions")
      .select("id, currency, profiles(full_name), plans(name)")
      .in("status", ["pending", "active", "suspended", "expired"]),
  ]);

  return (
    <>
      <PageTitle title="Paiements" subtitle="Les paiements sont immuables : une erreur se corrige par un remboursement tracé." />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Card title="Historique">
          <DataTable
            columns={[{ label: "Reçu" }, { label: "Client" }, { label: "Montant" }, { label: "Moyen" }, { label: "Référence" }, { label: "Date" }]}
            rows={(payments ?? []).map((p) => {
              const receipt = singleRelation(p.payment_receipts);
              const profile = singleRelation(p.profiles);
              return [
                receipt?.receipt_number ?? "—",
                profile?.full_name ?? "—",
                money(p.amount, p.currency),
                methodLabel[p.method] ?? p.method,
                p.transaction_ref ?? "—",
                dateTimeFr(p.paid_at),
              ];
            })}
            empty="Aucun paiement enregistré."
          />
        </Card>
        <Card title="Enregistrer un paiement">
          <ActionForm action={recordPayment} submitLabel="Enregistrer">
            <SelectField
              label="Abonnement"
              name="subscription_id"
              options={(subs ?? []).map((s) => ({
                value: s.id,
                label: `${singleRelation(s.profiles)?.full_name ?? "Client"}, ${singleRelation(s.plans)?.name ?? ""} (${s.currency})`,
              }))}
            />
            <Field label="Montant" name="amount" type="number" step="0.01" />
            <SelectField label="Devise" name="currency" options={[{ value: "USD", label: "USD" }, { value: "CDF", label: "CDF" }]} />
            <SelectField label="Moyen de paiement" name="method" options={methods} />
            <Field label="Référence de transaction" name="transaction_ref" required={false} placeholder="Obligatoire hors espèces" />
            <Field label="Notes" name="notes" required={false} />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
