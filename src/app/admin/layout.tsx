import { AppShell } from "@/components/AppShell";
import type { NavIconName } from "@/components/NavLinks";
import { requireRole, roleLabels, type Role } from "@/lib/auth";

const NAV: { href: string; label: string; icon: NavIconName; roles: Role[] }[] = [
  { href: "/admin", label: "Vue d'ensemble", icon: "overview", roles: ["super_admin", "admin", "manager", "accountant"] },
  { href: "/admin/clients", label: "Clients", icon: "clients", roles: ["admin", "manager"] },
  { href: "/admin/abonnements", label: "Abonnements", icon: "subscriptions", roles: ["admin", "manager", "accountant"] },
  { href: "/admin/paiements", label: "Paiements", icon: "payments", roles: ["admin", "manager", "accountant"] },
  { href: "/admin/collectes", label: "Collectes", icon: "collections", roles: ["admin", "manager"] },
  { href: "/admin/tricycles", label: "Tricycles", icon: "vehicles", roles: ["admin", "manager", "accountant"] },
  { href: "/admin/depenses", label: "Dépenses", icon: "expenses", roles: ["admin", "manager", "accountant"] },
  { href: "/admin/recyclage", label: "Recyclage", icon: "recycling", roles: ["admin", "manager", "accountant"] },
  { href: "/admin/reclamations", label: "Réclamations", icon: "complaints", roles: ["admin", "manager"] },
  { href: "/admin/utilisateurs", label: "Utilisateurs", icon: "users", roles: ["admin", "super_admin"] },
  { href: "/admin/tournees", label: "Tournées", icon: "collections", roles: ["admin", "manager", "super_admin"] },
  { href: "/admin/rapports", label: "Rapports", icon: "overview", roles: ["admin", "manager", "accountant", "super_admin"] },
  { href: "/admin/parametres", label: "Paramètres", icon: "overview", roles: ["super_admin"] },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const role = session.profile.role;
  return (
    <AppShell
      space="Administration"
      userName={session.profile.full_name}
      roleLabel={roleLabels[role]}
      nav={NAV.filter((n) => role === "super_admin" || n.roles.includes(role))}
    >
      {children}
    </AppShell>
  );
}
