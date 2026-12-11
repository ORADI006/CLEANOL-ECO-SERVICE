import { createFuelLog, createVehicle, createVehicleMaintenance, setVehicleStatus } from "@/actions/admin";
import { Badge, Card, DataTable, Field, PageTitle, SelectField } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, money, statusLabels } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Tricycles | CLEANOL ECO SERVICE" };

export default async function TricyclesPage() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canEdit = session.profile.role !== "accountant";
  const supabase = await createClient();
  const [{ data: vehicles }, { data: maint }, {data:fuel}] = await Promise.all([
    supabase.from("vehicles").select("id, code, brand, model, plate, capacity_kg, status").order("code"),
    supabase.from("vehicle_maintenance").select("id, kind, description, cost, currency, performed_on, vehicles(code)").order("performed_on", { ascending: false }).limit(50),
    supabase.from("fuel_logs").select("id, liters, cost, currency, filled_on, odometer_km, vehicles(code)").order("filled_on",{ascending:false}).limit(50),
  ]);
  const kind: Record<string, string> = { maintenance: "Entretien", breakdown: "Panne", part_replacement: "Pièce remplacée" };
  return <>
    <PageTitle title="Flotte, carburant et maintenance" subtitle="Suivi des tricycles, des immobilisations, des entretiens et des consommations."/>
    {canEdit && <div className="grid gap-5 xl:grid-cols-3">
      <Card title="Ajouter un tricycle">
        <form action={createVehicle} className="grid gap-3">
          <Field label="Code interne" name="code" placeholder="TR-004"/>
          <Field label="Marque" name="brand" required={false}/><Field label="Modèle" name="model" required={false}/>
          <Field label="Immatriculation" name="plate" required={false}/><Field label="N° châssis" name="chassis_number" required={false}/>
          <Field label="Capacité (kg)" name="capacity_kg" type="number" required={false}/><Field label="Date d'acquisition" name="acquired_on" type="date" required={false}/>
          <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Ajouter le tricycle</button>
        </form>
      </Card>
      <Card title="Enregistrer un entretien ou une panne">
        <form action={createVehicleMaintenance} className="grid gap-3">
          <SelectField label="Tricycle" name="vehicle_id" options={(vehicles??[]).map(v=>({value:v.id,label:v.code}))}/>
          <SelectField label="Type" name="kind" options={[{value:"maintenance",label:"Entretien"},{value:"breakdown",label:"Panne"},{value:"part_replacement",label:"Remplacement de pièce"}]}/>
          <Field label="Description" name="description"/><Field label="Pièces" name="parts" required={false}/>
          <div className="grid grid-cols-2 gap-2"><Field label="Coût" name="cost" type="number" step="0.01" required={false}/><SelectField label="Devise" name="currency" options={[{value:"USD",label:"USD"},{value:"CDF",label:"CDF"}]}/></div>
          <Field label="Date" name="performed_on" type="date"/>
          <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Enregistrer</button>
        </form>
      </Card>
      <Card title="Enregistrer du carburant">
        <form action={createFuelLog} className="grid gap-3">
          <SelectField label="Tricycle" name="vehicle_id" options={(vehicles??[]).map(v=>({value:v.id,label:v.code}))}/>
          <Field label="Litres" name="liters" type="number" step="0.01"/>
          <div className="grid grid-cols-2 gap-2"><Field label="Coût" name="cost" type="number" step="0.01" required={false}/><SelectField label="Devise" name="currency" options={[{value:"USD",label:"USD"},{value:"CDF",label:"CDF"}]}/></div>
          <Field label="Kilométrage" name="odometer_km" type="number" required={false}/><Field label="Date" name="filled_on" type="date"/>
          <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Enregistrer le plein</button>
        </form>
      </Card>
    </div>}
    <Card title="Parc automobile" className="mt-6">
      <DataTable columns={[{label:"Référence"},{label:"Marque / modèle"},{label:"Immatriculation"},{label:"Capacité"},{label:"Statut"},...(canEdit?[{label:"Actions"}]:[])]}
        rows={(vehicles??[]).map(v=>[v.code,[v.brand,v.model].filter(Boolean).join(" ")||"À renseigner",v.plate??"—",v.capacity_kg? v.capacity_kg+" kg":"—",<Badge key="s" tone={v.status==="available"?"good":v.status==="on_route"?"neutral":"warn"}>{statusLabels[v.status]??v.status}</Badge>,...(canEdit?[<form key="f" action={setVehicleStatus} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={v.id}/><button name="status" value="available" className="rounded-full bg-brand/20 px-3 py-1 text-xs text-brand">Disponible</button><button name="status" value="maintenance" className="rounded-full bg-white/10 px-3 py-1 text-xs">Maintenance</button><button name="status" value="immobilized" className="rounded-full bg-red-500/20 px-3 py-1 text-xs text-red-300">Immobilisé</button></form>]:[])])}/>
    </Card>
    <Card title="Historique des entretiens et pannes" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Tricycle"},{label:"Type"},{label:"Description"},{label:"Coût"}]} rows={(maint??[]).map(m=>[dateFr(m.performed_on),singleRelation(m.vehicles)?.code??"—",kind[m.kind]??m.kind,m.description,m.cost!=null&&m.currency?money(m.cost,m.currency):"—"])} empty="Aucun entretien enregistré."/></Card>
    <Card title="Historique du carburant" className="mt-6"><DataTable columns={[{label:"Date"},{label:"Tricycle"},{label:"Litres"},{label:"Kilométrage"},{label:"Coût"}]} rows={(fuel??[]).map(f=>[dateFr(f.filled_on),singleRelation(f.vehicles)?.code??"—",f.liters,f.odometer_km??"—",f.cost!=null&&f.currency?money(f.cost,f.currency):"—"])} empty="Aucun plein enregistré."/></Card>
  </>;
}
