import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { dateFr } from "@/lib/format";
import { ClientActions } from "./client-actions";

export const metadata = { title: "Clients | CLEANOL ECO SERVICE" };

export default async function ClientsPage() {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const canDeletePermanently = session.profile.role === "super_admin" && Boolean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);
  const [{ data: customers }, { data: plots }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, is_active, created_at").eq("role", "customer").order("created_at", { ascending: false }),
    supabase.from("plots").select("id, owner_id, reference, address, neighborhood, commune, service_status"),
  ]);
  const plotCount = new Map<string, number>();
  (plots ?? []).forEach((p) => plotCount.set(p.owner_id, (plotCount.get(p.owner_id) ?? 0) + 1));

  return (
    <>
      <PageTitle title="Clients" subtitle="Gestion des comptes, des statuts et des parcelles." />
      <Card>
        <DataTable
          columns={[{ label: "Nom" }, { label: "Téléphone" }, { label: "Parcelles" }, { label: "Inscrit le" }, { label: "Statut" }, { label: "Actions" }]}
          rows={(customers ?? []).map((c) => [
            c.full_name || "—",
            c.phone ?? "—",
            plotCount.get(c.id) ?? 0,
            dateFr(c.created_at),
            <Badge key="status" tone={c.is_active ? "good" : "bad"}>{c.is_active ? "Actif" : "Désactivé"}</Badge>,
            <ClientActions key={c.id} id={c.id} name={c.full_name || "ce client"} active={c.is_active} canDeletePermanently={canDeletePermanently} />,
          ])}
          empty="Aucun client inscrit pour le moment."
        />
      </Card>
      <p className="mt-3 text-sm text-muted-foreground">La désactivation conserve toutes les données. La suppression définitive est réservée au Super Admin et bloquée si le client possède un historique opérationnel.</p>
      {session.profile.role === "super_admin" && !(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY) && (
        <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Pour activer la suppression définitive, ajoutez la variable serveur SUPABASE_SECRET_KEY dans les paramètres Vercel du projet, puis redéployez. Cette clé ne doit jamais être exposée dans le navigateur.</p>
      )}
      <Card title="Parcelles" className="mt-6">
        <DataTable
          columns={[{ label: "Référence" }, { label: "Adresse" }, { label: "Quartier" }, { label: "Commune" }, { label: "Desserte" }]}
          rows={(plots ?? []).map((p) => [
            p.reference, p.address, p.neighborhood ?? "—", p.commune ?? "—",
            p.service_status === "served" ? "Desservie" : p.service_status === "not_served" ? "Non desservie" : "À étudier",
          ])}
          empty="Aucune parcelle enregistrée."
        />
      </Card>
    </>
  );
}
