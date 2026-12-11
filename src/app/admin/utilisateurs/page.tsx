import { updateUserRole } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Card, DataTable, PageTitle, inputCls } from "@/components/ui";
import { requireRole, roleLabels, type Role } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Utilisateurs | CLEANOL ECO SERVICE" };

export default async function UtilisateursPage() {
  const session = await requireRole(["admin"]);
  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, is_active")
    .order("created_at", { ascending: false });

  return (
    <>
      <PageTitle title="Utilisateurs et permissions" subtitle="Seul un administrateur peut changer un rôle. Les inscriptions publiques créent toujours des clients." />
      <Card>
        <DataTable
          columns={[{ label: "Nom" }, { label: "Téléphone" }, { label: "Rôle et statut" }]}
          rows={(users ?? []).map((u) => [
            <span key="n">{u.full_name || "—"}{u.id === session.userId ? " (vous)" : ""}</span>,
            u.phone ?? "—",
            <ActionForm key="f" action={updateUserRole} submitLabel="Enregistrer" className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={u.id} />
              <select name="role" defaultValue={u.role} className={`${inputCls} !w-auto !py-1.5`}>
                {(Object.keys(roleLabels) as Role[]).filter((r) => session.profile.role === "super_admin" || r !== "super_admin").map((r) => (
                  <option key={r} value={r} className="text-black">{roleLabels[r]}</option>
                ))}
              </select>
              <select name="is_active" defaultValue={String(u.is_active)} className={`${inputCls} !w-auto !py-1.5`}>
                <option value="true" className="text-black">Actif</option>
                <option value="false" className="text-black">Désactivé</option>
              </select>
            </ActionForm>,
          ])}
        />
      </Card>
    </>
  );
}
