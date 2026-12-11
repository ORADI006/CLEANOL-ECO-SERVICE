import { createRouteAdmin } from "@/actions/admin";
import { Card, DataTable, Field, PageTitle, SelectField, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Tournées | CLEANOL ECO SERVICE" };

export default async function TourneesPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const [{data:routes},{data:agents},{data:vehicles},{data:collections}] = await Promise.all([
    supabase.from("routes").select("id, route_date, zone, status, profiles:profiles!routes_agent_id_fkey(full_name), vehicles(code), route_stops(id)").order("route_date",{ascending:false}).limit(100),
    supabase.from("profiles").select("id,full_name").eq("role","agent").eq("is_active",true),
    supabase.from("vehicles").select("id,code").in("status",["available","on_route"]),
    supabase.from("collections").select("id,scheduled_date,plots(reference,address)").in("status",["planned","assigned","postponed"]).is("route_id",null).order("scheduled_date").limit(200),
  ]);
  return <>
    <PageTitle title="Tournées de collecte" subtitle="Regrouper les collectes par date, zone, agent et tricycle."/>
    <Card title="Créer une tournée">
      <form action={createRouteAdmin} className="grid gap-3">
        <div className="grid gap-3 md:grid-cols-3"><Field label="Date" name="route_date" type="date" defaultValue={todayLubumbashi()}/><Field label="Zone / commune" name="zone" required={false}/><SelectField label="Agent" name="agent_id" required={false} emptyLabel="À affecter" options={(agents??[]).map(a=>({value:a.id,label:a.full_name}))}/></div>
        <SelectField label="Tricycle" name="vehicle_id" required={false} emptyLabel="À affecter" options={(vehicles??[]).map(v=>({value:v.id,label:v.code}))}/>
        <label className="grid gap-2 text-sm text-white/70">Collectes à intégrer
          <select name="collection_ids" multiple size={Math.min(7,Math.max(3,(collections??[]).length))} className={inputCls}>
            {(collections??[]).map(c=>{const p=singleRelation(c.plots);return <option key={c.id} value={c.id} className="text-black">{dateFr(c.scheduled_date)} · {p?.reference ?? "Parcelle"} · {p?.address ?? ""}</option>;})}
          </select>
          <span className="text-xs text-white/40">Maintenir Ctrl (ou Cmd) pour sélectionner plusieurs collectes.</span>
        </label>
        <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Créer la tournée</button>
      </form>
    </Card>
    <Card title="Tournées enregistrées" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Zone"},{label:"Agent"},{label:"Tricycle"},{label:"Arrêts"},{label:"Statut"}]} rows={(routes??[]).map(r=>[dateFr(r.route_date),r.zone??"—",singleRelation(r.profiles)?.full_name??"Non affecté",singleRelation(r.vehicles)?.code??"—",Array.isArray(r.route_stops)?r.route_stops.length:0,statusLabels[r.status]??r.status])} empty="Aucune tournée créée."/></Card>
  </>;
}
