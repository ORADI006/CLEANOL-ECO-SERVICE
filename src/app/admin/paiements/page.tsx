import { recordPayment, refundPayment } from "@/actions/admin";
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
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canRefund = ["admin","accountant","super_admin"].includes(session.profile.role);
  const supabase = await createClient();
  const [{ data: payments }, { data: subs }, {data:refunds}] = await Promise.all([
    supabase.from("payments").select("id, amount, currency, method, transaction_ref, paid_at, profiles!payments_customer_id_fkey(full_name), payment_receipts(receipt_number)").order("paid_at", { ascending: false }).limit(100),
    supabase.from("subscriptions").select("id, currency, profiles(full_name), plans(name)").in("status", ["pending", "active", "suspended", "expired"]),
    supabase.from("payment_refunds").select("id,payment_id,amount,currency,reason,refunded_at").order("refunded_at",{ascending:false}).limit(100),
  ]);
  return <>
    <PageTitle title="Paiements et remboursements" subtitle="Historique financier traçable. Les paiements d'origine restent immuables." />
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <Card title="Historique des paiements"><DataTable columns={[{ label: "Reçu" }, { label: "Client" }, { label: "Montant" }, { label: "Moyen" }, { label: "Référence" }, { label: "Date" }]} rows={(payments ?? []).map((p) => {
        const receipt = singleRelation(p.payment_receipts); const profile = singleRelation(p.profiles);
        return [receipt?.receipt_number ?? "—",profile?.full_name ?? "—",money(p.amount, p.currency),methodLabel[p.method] ?? p.method,p.transaction_ref ?? "—",dateTimeFr(p.paid_at)];
      })} empty="Aucun paiement enregistré."/></Card>
      <Card title="Enregistrer un paiement">
        <ActionForm action={recordPayment} submitLabel="Enregistrer">
          <SelectField label="Abonnement" name="subscription_id" options={(subs ?? []).map((s) => ({value: s.id,label: `${singleRelation(s.profiles)?.full_name ?? "Client"}, ${singleRelation(s.plans)?.name ?? ""} (${s.currency})`}))}/>
          <Field label="Montant" name="amount" type="number" step="0.01"/>
          <SelectField label="Devise" name="currency" options={[{ value: "USD", label: "USD" }, { value: "CDF", label: "CDF" }]}/>
          <SelectField label="Moyen de paiement" name="method" options={methods}/>
          <Field label="Référence de transaction" name="transaction_ref" required={false} placeholder="Obligatoire hors espèces"/>
          <Field label="Notes" name="notes" required={false}/>
        </ActionForm>
      </Card>
    </div>
    {canRefund && <Card title="Enregistrer un remboursement" className="mt-6">
      <form action={refundPayment} className="grid gap-3 md:grid-cols-4">
        <SelectField label="Paiement d'origine" name="payment_id" options={(payments??[]).map(p=>({value:p.id,label:`${singleRelation(p.profiles)?.full_name??"Client"} · ${money(p.amount,p.currency)} · ${dateTimeFr(p.paid_at)}`}))}/>
        <Field label="Montant remboursé" name="amount" type="number" step="0.01"/>
        <Field label="Motif obligatoire" name="reason"/>
        <button className="self-end rounded-full bg-brand px-4 py-3 font-semibold text-black">Valider le remboursement</button>
      </form>
    </Card>}
    <Card title="Historique des remboursements" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Paiement"},{label:"Montant"},{label:"Motif"}]} rows={(refunds??[]).map(r=>[dateTimeFr(r.refunded_at),r.payment_id.slice(0,8),money(r.amount,r.currency),r.reason])} empty="Aucun remboursement enregistré."/></Card>
  </>;
}
