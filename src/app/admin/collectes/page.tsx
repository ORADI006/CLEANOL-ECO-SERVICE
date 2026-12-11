import { planCollection, updateCollectionAdmin } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Card, Field, PageTitle, SelectField, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Collectes | CLEANOL ECO SERVICE" };
const slots = [{ value: "morning", label: "Matin" },{ value: "afternoon", label: "Après-midi" },{ value: "evening", label: "Soir" }];
const reasons = [{ value: "scheduled", label: "Collecte régulière" },{ value: "one_off", label: "Collecte ponctuelle" },{ value: "retry", label: "Nouveau passage" }];

export default async function CollectesPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const [{ data: collections }, { data: plots }, { data: agents }, { data: vehicles }] = await Promise.all([
    supabase.from("collections").select("id, agent_id, vehicle_id, scheduled_date, time_slot, status, failure_reason, plots(reference, address), agent:profiles!collections_agent_id_fkey(full_name), vehicles(code)").order("scheduled_date", { ascending: false }).limit(100),
    supabase.from("plots").select("id, reference, address").order("reference"),
    supabase.from("profiles").select("id, full_name").eq("role", "agent").eq("is_active", true),
    supabase.from("vehicles").select("id, code, status").in("status", ["available", "on_route"]),
  ]);
  const slotLabel = Object.fromEntries(slots.map((s) => [s.value, s.label]));
  return <>
    <PageTitle title="Calendrier des collectes" subtitle="Planifier, affecter, reprogrammer et clôturer les collectes." />
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <Card title="Collectes planifiées">
        <div className="space-y-3">
          {(collections ?? []).map(c => {
            const plot=singleRelation(c.plots); const agent=singleRelation(c.agent); const vehicle=singleRelation(c.vehicles);
            return <div key={c.id} className="rounded-2xl border border-white/10 p-3">
              <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{plot?.reference ?? "Parcelle"} · {plot?.address ?? "—"}</p><p className="text-xs text-white/50">{dateFr(c.scheduled_date)} · {slotLabel[c.time_slot] ?? "Journée entière"}</p></div><Badge tone={c.status==="completed"?"good":c.status==="missed"?"bad":"warn"}>{statusLabels[c.status]??c.status}</Badge></div>
              <p className="mt-2 text-xs text-white/50">Agent : {agent?.full_name??"Non affecté"} · Tricycle : {vehicle?.code??"—"}</p>
              <form action={updateCollectionAdmin} className="mt-3 grid gap-2 md:grid-cols-4">
                <input type="hidden" name="id" value={c.id}/>
                <select name="status" defaultValue={c.status} className={inputCls}><option value="planned">Planifiée</option><option value="assigned">Affectée</option><option value="in_progress">En cours</option><option value="completed">Terminée</option><option value="missed">Manquée</option><option value="postponed">Reportée</option><option value="cancelled">Annulée</option></select>
                <select name="agent_id" defaultValue={c.agent_id ?? ""} className={inputCls}><option value="">Agent actuel / aucun</option>{(agents??[]).map(a=><option key={a.id} value={a.id} className="text-black">{a.full_name}</option>)}</select>
                <select name="vehicle_id" defaultValue={c.vehicle_id ?? ""} className={inputCls}><option value="">Tricycle actuel / aucun</option>{(vehicles??[]).map(v=><option key={v.id} value={v.id} className="text-black">{v.code}</option>)}</select>
                <input name="scheduled_date" type="date" defaultValue={c.scheduled_date} className={inputCls}/>
                <input name="failure_reason" defaultValue={c.failure_reason??""} placeholder="Motif si manquée" className={inputCls}/>
                <button className="rounded-full bg-white/10 px-3 py-2 text-sm md:col-span-4">Mettre à jour la collecte</button>
              </form>
            </div>;
          })}
          {(!collections || collections.length===0) && <p className="py-8 text-center text-white/50">Aucune collecte planifiée.</p>}
        </div>
      </Card>
      <Card title="Planifier une collecte">
        <ActionForm action={planCollection} submitLabel="Planifier">
          <SelectField label="Parcelle" name="plot_id" options={(plots ?? []).map((p) => ({ value: p.id, label: `${p.reference}, ${p.address}` }))} />
          <Field label="Date" name="scheduled_date" type="date" defaultValue={todayLubumbashi()} />
          <SelectField label="Créneau" name="time_slot" options={slots} required={false} emptyLabel="Journée entière" />
          <SelectField label="Motif" name="reason" options={reasons} />
          <SelectField label="Agent" name="agent_id" options={(agents ?? []).map((a) => ({ value: a.id, label: a.full_name }))} required={false} emptyLabel="Non affecté" />
          <SelectField label="Tricycle" name="vehicle_id" options={(vehicles ?? []).map((v) => ({ value: v.id, label: v.code }))} required={false} emptyLabel="Aucun" />
        </ActionForm>
      </Card>
    </div>
  </>;
}
