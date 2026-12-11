import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Réclamations | CLEANOL ECO SERVICE" };

export default async function ReclamationsPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const { data: complaints } = await supabase
    .from("complaints")
    .select("id, subject, description, priority, status, created_at, profiles!complaints_customer_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <PageTitle title="Réclamations" subtitle="Plaintes envoyées par les clients depuis leur espace." />
      <Card>
        <DataTable
          columns={[{ label: "Date" }, { label: "Client" }, { label: "Sujet" }, { label: "Priorité" }, { label: "Statut" }]}
          rows={(complaints ?? []).map((c) => [
            dateFr(c.created_at),
            singleRelation(c.profiles)?.full_name ?? "—",
            <div key="s"><p className="font-medium">{c.subject}</p><p className="text-xs text-white/50">{c.description}</p></div>,
            c.priority,
            <Badge key="st" tone={c.status === "resolved" || c.status === "closed" ? "good" : "warn"}>{statusLabels[c.status]}</Badge>,
          ])}
          empty="Aucune réclamation."
        />
      </Card>
    </>
  );
}
