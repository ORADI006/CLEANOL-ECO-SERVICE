import { updateCollectionStatus } from "@/actions/espaces";
import { Badge, Card, PageTitle, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Ma tournée | CLEANOL ECO SERVICE" };

export default async function EspaceAgent() {
  const session = await requireRole(["agent"]);
  const supabase = await createClient();
  const today = todayLubumbashi();

  const { data: collections } = await supabase
    .from("collections")
    .select(
      "id, scheduled_date, time_slot, status, plots(reference, address, neighborhood, access_instructions), customer:profiles!collections_customer_id_fkey(full_name, phone)",
    )
    .eq("agent_id", session.userId)
    .lte("scheduled_date", today)
    .in("status", ["assigned", "in_progress"])
    .order("scheduled_date");

  return (
    <>
      <PageTitle title="Ma tournée" subtitle="Vos collectes du jour et en retard. Vous ne voyez que celles qui vous sont affectées." />
      {(collections ?? []).length === 0 && (
        <Card>
          <p className="text-center text-white/60">Aucune collecte à effectuer pour le moment.</p>
        </Card>
      )}
      <div className="grid gap-4">
        {(collections ?? []).map((c) => {
          const plot = singleRelation(c.plots);
          const customer = singleRelation(c.customer);
          return (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-semibold">{plot?.reference}</p>
                  <p className="text-white/70">{[plot?.address, plot?.neighborhood].filter(Boolean).join(", ")}</p>
                  {plot?.access_instructions && <p className="mt-1 text-sm text-white/50">Accès : {plot.access_instructions}</p>}
                  <p className="mt-1 text-sm text-white/50">
                    {customer?.full_name}{customer?.phone ? `, ${customer.phone}` : ""}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p>{dateFr(c.scheduled_date)}{c.scheduled_date < today ? " (en retard)" : ""}</p>
                  <Badge tone={c.status === "in_progress" ? "good" : "neutral"}>{statusLabels[c.status]}</Badge>
                </div>
              </div>
              <form action={updateCollectionStatus} className="mt-4 grid gap-3">
                <input type="hidden" name="id" value={c.id} />
                <textarea name="notes" rows={2} placeholder="Notes de terrain (facultatif)" className={inputCls} />
                <input name="reason" placeholder="Motif (obligatoire si la collecte est manquée)" className={inputCls} />
                <div className="flex flex-wrap gap-2">
                  {c.status === "assigned" && (
                    <button name="action" value="start" className="press rounded-full bg-white/10 px-5 py-2.5 font-medium">Démarrer</button>
                  )}
                  <button name="action" value="complete" className="press rounded-full bg-brand px-5 py-2.5 font-semibold text-black">Terminée</button>
                  <button name="action" value="missed" className="press rounded-full bg-red-500/20 px-5 py-2.5 font-medium text-red-300">Manquée</button>
                </div>
              </form>
            </Card>
          );
        })}
      </div>
    </>
  );
}
