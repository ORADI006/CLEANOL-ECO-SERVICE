import { Badge, Card, DataTable, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, money, statusLabels } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Recyclage | CLEANOL ECO SERVICE" };

export default async function RecyclagePage() {
  await requireRole(["admin", "manager", "accountant"]);
  const supabase = await createClient();
  const [{ data: batches }, { data: sales }] = await Promise.all([
    supabase
      .from("recyclable_batches")
      .select("id, material, is_hazardous, collected_on, quantity, unit, status, destination")
      .order("collected_on", { ascending: false })
      .limit(100),
    supabase.from("recycling_sales").select("id, buyer, quantity, unit_price, total, currency, sold_on").order("sold_on", { ascending: false }).limit(50),
  ]);

  return (
    <>
      <PageTitle title="Recyclage" subtitle="Une matière n'est « valorisée » que si elle est vendue ou traitée avec preuve." />
      <Card title="Lots collectés">
        <DataTable
          columns={[{ label: "Date" }, { label: "Matière" }, { label: "Quantité" }, { label: "Destination" }, { label: "Statut" }]}
          rows={(batches ?? []).map((b) => [
            dateFr(b.collected_on),
            <span key="m" className="flex items-center gap-2">{b.material}{b.is_hazardous && <Badge tone="bad">Dangereux</Badge>}</span>,
            `${b.quantity} ${b.unit}`,
            b.destination ?? "—",
            statusLabels[b.status] ?? b.status,
          ])}
          empty="Aucun lot enregistré. La saisie des lots sera ajoutée dans la prochaine étape."
        />
      </Card>
      <Card title="Ventes" className="mt-6">
        <DataTable
          columns={[{ label: "Date" }, { label: "Acheteur" }, { label: "Quantité" }, { label: "Prix unitaire" }, { label: "Total" }]}
          rows={(sales ?? []).map((s) => [
            dateFr(s.sold_on),
            s.buyer ?? "—",
            s.quantity,
            money(s.unit_price, s.currency),
            money(s.total, s.currency),
          ])}
          empty="Aucune vente enregistrée."
        />
      </Card>
    </>
  );
}
