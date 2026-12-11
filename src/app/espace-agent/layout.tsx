import { AppShell } from "@/components/AppShell";
import { requireRole, roleLabels } from "@/lib/auth";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["agent"]);
  return (
    <AppShell
      space="Espace agent"
      userName={session.profile.full_name}
      roleLabel={roleLabels.agent}
      nav={[{ href: "/espace-agent", label: "Ma tournée", icon: "collections" }]}
    >
      {children}
    </AppShell>
  );
}
