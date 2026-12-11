import { replyToComplaint } from "@/actions/admin";
import { Badge, Card, PageTitle, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, statusLabels } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Réclamations | CLEANOL ECO SERVICE" };

export default async function ReclamationsPage() {
  await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const [{ data: complaints }, { data: updates }] = await Promise.all([
    supabase.from("complaints").select("id, subject, description, priority, status, created_at, profiles!complaints_customer_id_fkey(full_name)").order("created_at", { ascending: false }).limit(100),
    supabase.from("complaint_updates").select("id, complaint_id, message, created_at, profiles:profiles!complaint_updates_author_id_fkey(full_name)").order("created_at", { ascending: false }).limit(300),
  ]);
  return <>
    <PageTitle title="Réclamations" subtitle="Répondre aux clients, affecter le suivi et clôturer les demandes." />
    <div className="grid gap-4">
      {(complaints ?? []).map((c) => {
        const history = (updates ?? []).filter((u) => u.complaint_id === c.id);
        return <Card key={c.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-semibold">{c.subject}</p><p className="text-xs text-white/50">{singleRelation(c.profiles)?.full_name ?? "Client"} · {dateFr(c.created_at)}</p></div>
            <div className="flex gap-2"><Badge tone={c.priority === "urgent" || c.priority === "high" ? "bad" : "warn"}>{c.priority}</Badge><Badge tone={c.status === "resolved" || c.status === "closed" ? "good" : "warn"}>{statusLabels[c.status] ?? c.status}</Badge></div>
          </div>
          <p className="mt-3 text-sm text-white/70">{c.description}</p>
          {history.length > 0 && <div className="mt-4 space-y-2 border-l border-white/15 pl-3">{history.map((u) => <div key={u.id} className="text-sm"><p className="text-white/80">{u.message}</p><p className="text-xs text-white/40">{singleRelation(u.profiles)?.full_name ?? "Équipe"} · {dateFr(u.created_at)}</p></div>)}</div>}
          <form action={replyToComplaint} className="mt-4 grid gap-2 md:grid-cols-[1fr_10rem_auto]">
            <input type="hidden" name="id" value={c.id} />
            <input name="message" required minLength={3} placeholder="Réponse ou note de suivi…" className={inputCls} />
            <select name="status" defaultValue={c.status} className={inputCls}><option value="open">Ouverte</option><option value="in_progress">En traitement</option><option value="resolved">Résolue</option><option value="closed">Fermée</option></select>
            <button className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-black">Répondre</button>
          </form>
        </Card>;
      })}
      {(!complaints || complaints.length === 0) && <Card>Aucune réclamation pour le moment.</Card>}
    </div>
  </>;
}
