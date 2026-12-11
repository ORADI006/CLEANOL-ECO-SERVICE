"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import {
  activationSchema,
  collectionSchema,
  expenseSchema,
  paymentSchema,
  roleSchema,
} from "@/schemas";
import type { FormState } from "@/actions/auth";

// Chaque action revérifie le rôle côté serveur ; la RLS protège aussi la base.

export async function recordPayment(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const parsed = paymentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("id, customer_id, currency")
    .eq("id", v.subscription_id)
    .single();
  if (!sub) return { error: "Abonnement introuvable." };
  if (sub.currency !== v.currency) {
    return { error: `Cet abonnement est en ${sub.currency} : aucune conversion automatique n'est appliquée.` };
  }
  if (v.method !== "cash" && !v.transaction_ref) {
    return { error: "Une référence de transaction est obligatoire (hors espèces)." };
  }

  const { error } = await supabase.from("payments").insert({
    customer_id: sub.customer_id,
    subscription_id: sub.id,
    amount: v.amount,
    currency: v.currency,
    method: v.method,
    transaction_ref: v.transaction_ref ?? null,
    notes: v.notes ?? null,
    recorded_by: session.userId,
  });
  if (error) {
    if (error.code === "23505") {
      return { error: "Ce paiement (même moyen et même référence) est déjà enregistré." };
    }
    return { error: "Enregistrement impossible." };
  }
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
  return { message: "Paiement enregistré, reçu généré." };
}

export async function activateSubscription(_p: FormState, fd: FormData): Promise<FormState> {
  await requireRole(["admin", "manager"]);
  const parsed = activationSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase
    .from("subscriptions")
    .update({ status: "active", start_date: parsed.data.start_date, end_date: parsed.data.end_date })
    .eq("id", parsed.data.id);
  if (error) return { error: "Activation impossible." };
  revalidatePath("/admin/abonnements");
  return { message: "Abonnement activé." };
}

export async function setSubscriptionStatus(fd: FormData) {
  await requireRole(["admin", "manager"]);
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!["suspended", "cancelled", "expired"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("subscriptions").update({ status }).eq("id", id);
  revalidatePath("/admin/abonnements");
}

export async function planCollection(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["admin", "manager"]);
  const parsed = collectionSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: plot } = await supabase.from("plots").select("id, owner_id").eq("id", v.plot_id).single();
  if (!plot) return { error: "Parcelle introuvable." };
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("plot_id", plot.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("collections").insert({
    customer_id: plot.owner_id,
    plot_id: plot.id,
    subscription_id: sub?.id ?? null,
    scheduled_date: v.scheduled_date,
    time_slot: v.time_slot,
    reason: v.reason,
    agent_id: v.agent_id ?? null,
    vehicle_id: v.vehicle_id ?? null,
    status: v.agent_id ? "assigned" : "planned",
    created_by: session.userId,
  });
  if (error) {
    if (error.code === "23505") return { error: "Une collecte existe déjà pour cette parcelle, cette date et ce créneau." };
    if (error.code === "P0001") return { error: error.message };
    return { error: "Planification impossible." };
  }
  revalidatePath("/admin/collectes");
  return { message: "Collecte planifiée." };
}

export async function createExpense(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["admin", "accountant"]);
  const parsed = expenseSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    ...parsed.data,
    description: parsed.data.description ?? null,
    reference: parsed.data.reference ?? null,
    recorded_by: session.userId,
  });
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/admin/depenses");
  revalidatePath("/admin");
  return { message: "Dépense enregistrée." };
}

export async function setVehicleStatus(fd: FormData) {
  await requireRole(["admin", "manager"]);
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!["available", "maintenance", "immobilized"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("vehicles").update({ status }).eq("id", id);
  revalidatePath("/admin/tricycles");
}

export async function updateUserRole(_p: FormState, fd: FormData): Promise<FormState> {
  const session = await requireRole(["admin"]);
  const parsed = roleSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.id === session.userId && (parsed.data.role !== "admin" || !parsed.data.is_active)) {
    return { error: "Vous ne pouvez pas retirer vos propres droits d'administrateur." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role, is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);
  if (error) return { error: "Modification refusée." };
  revalidatePath("/admin/utilisateurs");
  return { message: "Utilisateur mis à jour." };
}
