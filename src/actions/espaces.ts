"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { complaintSchema, plotSchema } from "@/schemas";
import type { FormState } from "@/actions/auth";

export async function createPlot(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["customer"]);
  const parsed = plotSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("plots").insert({
    owner_id: session.userId,
    reference: parsed.data.reference,
    address: parsed.data.address,
    neighborhood: parsed.data.neighborhood ?? null,
    commune: parsed.data.commune ?? null,
    access_instructions: parsed.data.access_instructions ?? null,
  });
  if (error) {
    if (error.code === "23505") return { error: "Vous avez déjà une parcelle avec cette référence." };
    return { error: "Enregistrement impossible." };
  }
  revalidatePath("/espace-client");
  return { message: "Parcelle ajoutée." };
}

// Le client DEMANDE un abonnement (statut « en attente ») ; un gestionnaire l'active.
export async function requestSubscription(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["customer"]);
  const plotId = String(fd.get("plot_id") ?? "");
  const planId = String(fd.get("plan_id") ?? "");
  if (!plotId || !planId) return { error: "Choisissez une parcelle et une formule." };

  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("plans")
    .select("id, price, currency")
    .eq("id", planId)
    .eq("is_active", true)
    .single();
  if (!plan) return { error: "Formule introuvable." };

  const { error } = await supabase.from("subscriptions").insert({
    customer_id: session.userId,
    plot_id: plotId,
    plan_id: plan.id,
    price_snapshot: plan.price,
    currency: plan.currency,
    status: "pending",
  });
  if (error) return { error: "Demande impossible. Vérifiez la parcelle choisie." };
  revalidatePath("/espace-client");
  return { message: "Demande envoyée. Elle sera activée après validation et paiement." };
}

export async function submitComplaint(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["customer"]);
  const parsed = complaintSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("complaints").insert({
    customer_id: session.userId,
    subject: parsed.data.subject,
    description: parsed.data.description,
    plot_id: parsed.data.plot_id ?? null,
    status: "open",
  });
  if (error) return { error: "Envoi impossible." };
  revalidatePath("/espace-client");
  return { message: "Réclamation envoyée." };
}

// Agent : démarrer, terminer ou signaler une collecte manquée (ses collectes uniquement).
export async function updateCollectionStatus(fd: FormData) {
  const session = await requireRole(["agent"]);
  const id = String(fd.get("id") ?? "");
  const action = String(fd.get("action") ?? "");
  const notes = String(fd.get("notes") ?? "").trim() || null;
  const reason = String(fd.get("reason") ?? "").trim() || null;
  const now = new Date().toISOString();

  const patch =
    action === "start"
      ? { status: "in_progress", started_at: now }
      : action === "complete"
        ? { status: "completed", completed_at: now, field_notes: notes }
        : action === "missed" && reason
          ? { status: "missed", failure_reason: reason, field_notes: notes }
          : null;
  if (!patch) return;

  const supabase = await createClient();
  await supabase.from("collections").update(patch).eq("id", id).eq("agent_id", session.userId);
  revalidatePath("/espace-agent");
}
