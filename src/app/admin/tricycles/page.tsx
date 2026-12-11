import { setVehicleStatus } from "@/actions/admin";
import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, money, statusLabels } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Tricycles | CLEANOL ECO SERVICE" };

export default async function TricyclesPage() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canEdit = session.profile.role !== "accountant";
  const supabase = await createClient();
  const [{ data: vehicles }, { data: maint }] = await Promise.all([
    supabase.from("vehicles").select("id, code, brand, model, plate, capacity_kg, status").order("code"),
    supabase
      .from("vehicle_maintenance")
      .select("id, kind, description, cost, currency, performed_on, vehicles(code)")
      .order("performed_on", { ascending: false })
      .limit(50),
  ]);
  const kind: Record<string, string> = { maintenance: "Entretien", breakdown: "Panne", part_replacement: "Pièce remplacée" };

  return (
    <>
      <PageTitle title="Tricycles et maintenance" subtitle="Un tricycle en maintenance ou immobilisé ne peut pas être affecté à une collecte." />
      <Card>
        <DataTable
          columns={[{ label: "Référence" }, { label: "Marque / modèle" }, { label: "Capacité" }, { label: "Statut" }, ...(canEdit ? [{ label: "Changer le statut" }] : [])]}
          rows={(vehicles ?? []).map((v) => [
            v.code,
            [v.brand, v.model].filter(Boolean).join(" ") || "À renseigner",
            v.capacity_kg ? `${v.capacity_kg} kg` : "—",
            <Badge key="s" tone={v.status === "available" ? "good" : v.status === "on_route" ? "neutral" : "warn"}>{statusLabels[v.status]}</Badge>,
            ...(canEdit
              ? [
                  <form key="f" action={setVehicleStatus} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={v.id} />
                    <button name="status" value="available" className="rounded-full bg-brand/20 px-3 py-1 text-xs text-brand">Disponible</button>
                    <button name="status" value="maintenance" className="rounded-full bg-white/10 px-3 py-1 text-xs">Maintenance</button>
                    <button name="status" value="immobilized" className="rounded-full bg-red-500/20 px-3 py-1 text-xs text-red-300">Immobilisé</button>
                  </form>,
                ]
              : []),
          ])}
        />
      </Card>
      <Card title="Entretiens et pannes" className="mt-6">
        <DataTable
          columns={[{ label: "Date" }, { label: "Tricycle" }, { label: "Type" }, { label: "Description" }, { label: "Coût" }]}
          rows={(maint ?? []).map((m) => [
            dateFr(m.performed_on),
            singleRelation(m.vehicles)?.code ?? "—",
            kind[m.kind] ?? m.kind,
            m.description,
            m.cost != null && m.currency ? money(m.cost, m.currency) : "—",
          ])}
          empty="Aucun entretien enregistré."
        />
      </Card>
    </>
  );
}
