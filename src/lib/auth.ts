import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export type Role = "super_admin" | "admin" | "manager" | "agent" | "accountant" | "customer";

export const roleLabels: Record<Role, string> = {
  super_admin: "Super administrateur",
  admin: "Administrateur",
  manager: "Gestionnaire",
  agent: "Agent de collecte",
  accountant: "Comptable",
  customer: "Client",
};

export const STAFF_ROLES: Role[] = ["super_admin", "admin", "manager", "accountant"];

export function homeFor(role: Role): string {
  if (role === "customer") return "/espace-client";
  if (role === "agent") return "/espace-agent";
  return "/admin";
}

export type Session = {
  userId: string;
  email: string | undefined;
  profile: { id: string; full_name: string; role: Role; is_active: boolean };
};

// Le rôle est TOUJOURS lu en base, jamais depuis le navigateur.
export async function getSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", user.id)
    .single();
  if (!profile) return null;
  return {
    userId: user.id,
    email: user.email,
    profile: profile as Session["profile"],
  };
}

export async function requireRole(roles: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/connexion");
  if (!session.profile.is_active) redirect("/connexion?erreur=inactif");
  if (session.profile.role !== "super_admin" && !roles.includes(session.profile.role)) {
    redirect(homeFor(session.profile.role));
  }
  return session;
}
