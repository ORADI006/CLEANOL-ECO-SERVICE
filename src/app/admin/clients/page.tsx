import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { dateFr } from "@/lib/format";

export const metadata = { title: "Clients | CLEANOL ECO SERVICE" };

export default async function ClientsPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const [{ data: customers }, { data: plots }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, is_active, created_at").eq("role", "customer").order("created_at", { ascending: false }),
    supabase.from("plots").select("id, owner_id, reference, address, neighborhood, commune, service_status"),
  ]);
  const plotCount = new Map<string, number>();
  (plots ?? []).forEach((p) => plotCount.set(p.owner_id, (plotCount.get(p.owner_id) ?? 0) + 1));

  return (
    <>
      <PageTitle title="Clients" subtitle="Ménages, propriétaires et entreprises inscrits." />
      <Card>
        <DataTable
          columns={[{ label: "Nom" }, { label: "Téléphone" }, { label: "Parcelles" }, { label: "Inscrit le" }, { label: "Statut" }]}
          rows={(customers ?? []).map((c) => [
            c.full_name || "—",
            c.phone ?? "—",
            plotCount.get(c.id) ?? 0,
            dateFr(c.created_at),
            <Badge key="s" tone={c.is_active ? "good" : "bad"}>{c.is_active ? "Actif" : "Désactivé"}</Badge>,
          ])}
          empty="Aucun client inscrit pour le moment."
        />
      </Card>
      <Card title="Parcelles" className="mt-6">
        <DataTable
          columns={[{ label: "Référence" }, { label: "Adresse" }, { label: "Quartier" }, { label: "Commune" }, { label: "Desserte" }]}
          rows={(plots ?? []).map((p) => [
            p.reference,
            p.address,
            p.neighborhood ?? "—",
            p.commune ?? "—",
            p.service_status === "served" ? "Desservie" : p.service_status === "not_served" ? "Non desservie" : "À étudier",
          ])}
          empty="Aucune parcelle enregistrée."
        />
      </Card>
    </>
  );
}
