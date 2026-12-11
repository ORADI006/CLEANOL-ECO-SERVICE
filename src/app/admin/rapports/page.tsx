import { Card, DataTable, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { formatTotals, monthStartLubumbashi, sumByCurrency, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Rapports | CLEANOL ECO SERVICE" };

export default async function RapportsPage() {
  await requireRole(["admin","manager","accountant"]);
  const supabase = await createClient();
  const start = monthStartLubumbashi();
  const [payments, refunds, expenses, sales, collections, complaints] = await Promise.all([
    supabase.from("payments").select("amount,currency").gte("paid_at",start),
    supabase.from("payment_refunds").select("amount,currency").gte("refunded_at",start),
    supabase.from("expenses").select("amount,currency").gte("spent_on",start),
    supabase.from("recycling_sales").select("total,currency").gte("sold_on",start),
    supabase.from("collections").select("status").gte("scheduled_date",start).lte("scheduled_date",todayLubumbashi()),
    supabase.from("complaints").select("status").gte("created_at",start),
  ]);
  const received=sumByCurrency(payments.data??[]);
  const refunded=sumByCurrency(refunds.data??[]);
  const spent=sumByCurrency(expenses.data??[]);
  const recycle=sumByCurrency((sales.data??[]).map(r=>({amount:r.total,currency:r.currency})));
  const countStatus=(rows:{status:string}[]|null,status:string)=>(rows??[]).filter(r=>r.status===status).length;
  return <>
    <PageTitle title="Rapports de gestion" subtitle="Synthèse du mois en cours, basée sur les opérations enregistrées. Les devises restent séparées."/>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card title="Encaissements"><p className="text-2xl font-bold">{formatTotals(received)}</p></Card>
      <Card title="Remboursements"><p className="text-2xl font-bold">{formatTotals(refunded)}</p></Card>
      <Card title="Dépenses"><p className="text-2xl font-bold">{formatTotals(spent)}</p></Card>
      <Card title="Ventes recyclage"><p className="text-2xl font-bold">{formatTotals(recycle)}</p></Card>
    </div>
    <Card title="Activité opérationnelle" className="mt-6">
      <DataTable columns={[{label:"Indicateur"},{label:"Nombre"}]} rows={[
        ["Collectes terminées",countStatus(collections.data,"completed")],
        ["Collectes manquées",countStatus(collections.data,"missed")],
        ["Collectes planifiées / affectées",countStatus(collections.data,"planned")+countStatus(collections.data,"assigned")],
        ["Réclamations ouvertes",countStatus(complaints.data,"open")],
        ["Réclamations en traitement",countStatus(complaints.data,"in_progress")],
        ["Réclamations résolues",countStatus(complaints.data,"resolved")],
      ]}/>
    </Card>
  </>;
}
