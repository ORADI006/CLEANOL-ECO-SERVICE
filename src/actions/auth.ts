"use server";

import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getSession, homeFor } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/schemas";

export type FormState = { error?: string; message?: string };

const NOT_CONFIGURED =
  "Le service n'est pas encore configuré (clés Supabase manquantes dans .env.local).";

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "E-mail ou mot de passe incorrect." };

  const session = await getSession();
  if (!session) return { error: "Profil introuvable. Contactez l'administrateur." };
  if (!session.profile.is_active) {
    await supabase.auth.signOut();
    return { error: "Ce compte est désactivé." };
  }
  redirect(homeFor(session.profile.role));
}

// L'inscription publique crée TOUJOURS un client : le rôle est imposé par la base.
export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name, phone: parsed.data.phone } },
  });
  if (error) {
    // Affiche un message utile en développement au lieu de masquer la cause Supabase.
    console.error("Erreur Supabase signUp:", error.message);
    return { error: error.message };
  }
  if (data.session) redirect("/espace-client");
  return { message: "Compte créé. Vérifiez votre e-mail pour confirmer votre inscription." };
}

export async function logout() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
