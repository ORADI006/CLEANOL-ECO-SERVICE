import { AppShell } from "@/components/AppShell";
import { requireRole, roleLabels } from "@/lib/auth";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["customer"]);
  return (
    <AppShell
      space="Espace client"
      userName={session.profile.full_name}
      roleLabel={roleLabels.customer}
      nav={[{ href: "/espace-client", label: "Mon espace", icon: "overview" }]}
    >
      {children}
    </AppShell>
  );
}
