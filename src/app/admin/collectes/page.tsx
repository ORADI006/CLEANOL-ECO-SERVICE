import { planCollection } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Card, DataTable, Field, PageTitle, SelectField } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Collectes | CLEANOL ECO SERVICE" };

const slots = [
  { value: "morning", label: "Matin" },
  { value: "afternoon", label: "Après-midi" },
  { value: "evening", label: "Soir" },
];
const reasons = [
  { value: "scheduled", label: "Collecte régulière" },
  { value: "one_off", label: "Collecte ponctuelle" },
  { value: "retry", label: "Nouveau passage" },
];

export default async function CollectesPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const [{ data: collections }, { data: plots }, { data: agents }, { data: vehicles }] = await Promise.all([
    supabase
      .from("collections")
      .select("id, scheduled_date, time_slot, status, failure_reason, plots(reference, address), agent:profiles!collections_agent_id_fkey(full_name), vehicles(code)")
      .order("scheduled_date", { ascending: false })
      .limit(100),
    supabase.from("plots").select("id, reference, address").order("reference"),
    supabase.from("profiles").select("id, full_name").eq("role", "agent").eq("is_active", true),
    supabase.from("vehicles").select("id, code, status").in("status", ["available", "on_route"]),
  ]);
  const slotLabel = Object.fromEntries(slots.map((s) => [s.value, s.label]));

  return (
    <>
      <PageTitle title="Calendrier des collectes" subtitle="Planification, affectation aux agents et aux tricycles." />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Card title="Collectes">
          <DataTable
            columns={[{ label: "Date" }, { label: "Parcelle" }, { label: "Agent" }, { label: "Tricycle" }, { label: "Statut" }]}
            rows={(collections ?? []).map((c) => {
              const plot = singleRelation(c.plots);
              const agent = singleRelation(c.agent);
              const vehicle = singleRelation(c.vehicles);
              return [
                <span key="d">{dateFr(c.scheduled_date)}{c.time_slot ? `, ${slotLabel[c.time_slot]}` : ""}</span>,
                plot ? `${plot.reference}, ${plot.address}` : "—",
                agent?.full_name ?? "Non affecté",
                vehicle?.code ?? "—",
              <span key="s" className="flex flex-col gap-1">
                <Badge tone={c.status === "completed" ? "good" : c.status === "missed" ? "bad" : "neutral"}>{statusLabels[c.status]}</Badge>
                {c.failure_reason && <span className="text-xs text-white/50">{c.failure_reason}</span>}
              </span>,
              ];
            })}
            empty="Aucune collecte planifiée."
          />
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
    </>
  );
}
