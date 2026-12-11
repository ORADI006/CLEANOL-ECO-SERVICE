import { createRecyclableBatch, createRecyclingSale } from "@/actions/admin";
import { Badge, Card, DataTable, Field, PageTitle, SelectField } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, money } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Recyclage | CLEANOL ECO SERVICE" };

export default async function RecyclagePage() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canRecord = ["admin", "manager"].includes(session.profile.role) || session.profile.role === "super_admin";
  const supabase = await createClient();
  const [{ data: batches }, { data: sales }] = await Promise.all([
    supabase.from("recyclable_batches").select("id, material, is_hazardous, collected_on, quantity, unit, status, destination").order("collected_on", { ascending: false }).limit(100),
    supabase.from("recycling_sales").select("id, batch_id, buyer, quantity, unit_price, total, currency, sold_on").order("sold_on", { ascending: false }).limit(100),
  ]);
  const saleOptions = (batches ?? []).filter((b) => !b.is_hazardous && b.status !== "discarded").map((b) => ({ value: b.id, label: `${b.material} · ${b.quantity} ${b.unit} · ${b.status}` }));
  return <>
    <PageTitle title="Recyclage et valorisation" subtitle="Suivre les matières récupérées, leur destination et les revenus de revente." />
    {canRecord && <div className="grid gap-5 xl:grid-cols-2">
      <Card title="Enregistrer un lot récupéré">
        <form action={createRecyclableBatch} className="grid gap-3">
          <Field label="Matière" name="material" placeholder="Plastique, carton, métal…" />
          <div className="grid grid-cols-2 gap-3"><Field label="Quantité" name="quantity" type="number" step="0.01"/><SelectField label="Unité" name="unit" options={[{value:"kg",label:"Kilogrammes"},{value:"t",label:"Tonnes"}]}/></div>
          <div className="grid grid-cols-2 gap-3"><Field label="Date de collecte" name="collected_on" type="date"/><SelectField label="Statut" name="status" options={[{value:"collected",label:"Récupéré"},{value:"sorted",label:"Trié"},{value:"discarded",label:"Écarté"}]}/></div>
          <Field label="Origine" name="origin" required={false}/><Field label="Destination prévue" name="destination" required={false}/>
          <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="is_hazardous"/> Matière dangereuse (interdite à la vente)</label>
          <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Enregistrer le lot</button>
        </form>
      </Card>
      <Card title="Enregistrer une vente de matière">
        <form action={createRecyclingSale} className="grid gap-3">
          <SelectField label="Lot disponible" name="batch_id" options={saleOptions}/>
          <Field label="Acheteur" name="buyer" required={false}/>
          <div className="grid grid-cols-2 gap-3"><Field label="Quantité vendue" name="quantity" type="number" step="0.01"/><Field label="Prix unitaire" name="unit_price" type="number" step="0.01"/></div>
          <div className="grid grid-cols-2 gap-3"><SelectField label="Devise" name="currency" options={[{value:"USD",label:"USD"},{value:"CDF",label:"CDF"}]}/><Field label="Date de vente" name="sold_on" type="date"/></div>
          <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Enregistrer la vente</button>
        </form>
      </Card>
    </div>}
    <Card title="Lots récupérés" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Matière"},{label:"Quantité"},{label:"Destination"},{label:"Statut"}]} rows={(batches ?? []).map((b)=>[dateFr(b.collected_on),<span key="m" className="flex gap-2">{b.material}{b.is_hazardous && <Badge tone="bad">Dangereux</Badge>}</span>,`${b.quantity} ${b.unit}`,b.destination ?? "—",b.status])} empty="Aucun lot enregistré."/></Card>
    <Card title="Historique des ventes" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Acheteur"},{label:"Quantité"},{label:"Prix unitaire"},{label:"Total"}]} rows={(sales ?? []).map((s)=>[dateFr(s.sold_on),s.buyer ?? "—",s.quantity,money(s.unit_price,s.currency),money(s.total ?? Number(s.quantity)*Number(s.unit_price),s.currency)])} empty="Aucune vente enregistrée."/></Card>
  </>;
}
