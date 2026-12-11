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
  if (parsed.data.id === session.userId && (!parsed.data.is_active || (session.profile.role === "super_admin" ? parsed.data.role !== "super_admin" : parsed.data.role !== "admin"))) {
    return { error: "Vous ne pouvez pas retirer vos propres droits d'administration." };
  }
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role").eq("id", parsed.data.id).single();
  if (!target) return { error: "Utilisateur introuvable." };
  if ((parsed.data.role === "super_admin" || target.role === "super_admin") && session.profile.role !== "super_admin") {
    return { error: "Seul le Super Administrateur peut attribuer ou retirer ce niveau." };
  }
  if (target.role === "super_admin" && parsed.data.id === session.userId && parsed.data.role !== "super_admin") {
    return { error: "Vous ne pouvez pas retirer votre propre niveau Super Administrateur." };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role, is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);
  if (error) return { error: "Modification refusée." };
  revalidatePath("/admin/utilisateurs");
  return { message: "Utilisateur mis à jour." };
}


export async function updateCollectionAdmin(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const agentId = String(fd.get("agent_id") ?? "") || null;
  const vehicleId = String(fd.get("vehicle_id") ?? "") || null;
  const failureReason = String(fd.get("failure_reason") ?? "").trim() || null;
  if (!id || !["planned", "assigned", "in_progress", "completed", "missed", "postponed", "cancelled"].includes(status)) return;
  const patch: Record<string, unknown> = { status, agent_id: agentId, vehicle_id: vehicleId, failure_reason: failureReason };
  const scheduledDate = String(fd.get("scheduled_date") ?? "");
  if (scheduledDate) patch.scheduled_date = scheduledDate;
  if (status === "in_progress") patch.started_at = new Date().toISOString();
  if (status === "completed") { patch.started_at = new Date().toISOString(); patch.completed_at = new Date().toISOString(); patch.failure_reason = null; }
  if (status === "missed" && !failureReason) return;
  const { error } = await supabase.from("collections").update(patch).eq("id", id);
  if (!error) {
    await supabase.from("audit_logs").insert({ table_name: "collections", record_id: id, action: "admin_update", actor_id: session.userId, new_data: patch });
  }
  revalidatePath("/admin/collectes");
  revalidatePath("/admin/tournees");
}

export async function replyToComplaint(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const message = String(fd.get("message") ?? "").trim();
  const status = String(fd.get("status") ?? "in_progress");
  if (!id || message.length < 3 || !["open", "in_progress", "resolved", "closed"].includes(status)) return;
  const { error: replyError } = await supabase.from("complaint_updates").insert({ complaint_id: id, author_id: session.userId, message });
  if (replyError) return;
  const patch: Record<string, unknown> = { status };
  if (status === "resolved" || status === "closed") { patch.resolved_at = new Date().toISOString(); patch.resolution = message; }
  else patch.resolved_at = null;
  patch.assigned_to = session.userId;
  await supabase.from("complaints").update(patch).eq("id", id);
  revalidatePath("/admin/reclamations");
}

export async function createRecyclableBatch(fd: FormData) {
  const session = await requireRole(["admin", "manager", "agent"]);
  const supabase = await createClient();
  const material = String(fd.get("material") ?? "").trim();
  const quantity = Number(fd.get("quantity"));
  const unit = String(fd.get("unit") ?? "kg");
  const status = String(fd.get("status") ?? "collected");
  if (!material || !(quantity > 0) || !["kg", "t"].includes(unit) || !["collected", "sorted", "discarded"].includes(status)) return;
  await supabase.from("recyclable_batches").insert({
    material, quantity, unit, status, is_hazardous: fd.get("is_hazardous") === "on",
    collected_on: String(fd.get("collected_on") ?? new Date().toISOString().slice(0, 10)),
    origin: String(fd.get("origin") ?? "") || null, destination: String(fd.get("destination") ?? "") || null,
    recorded_by: session.userId,
  });
  revalidatePath("/admin/recyclage");
}

export async function createRecyclingSale(fd: FormData) {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const supabase = await createClient();
  const batchId = String(fd.get("batch_id") ?? "");
  const quantity = Number(fd.get("quantity"));
  const unitPrice = Number(fd.get("unit_price"));
  const currency = String(fd.get("currency") ?? "USD");
  const { data: batch } = await supabase.from("recyclable_batches").select("id, quantity, unit, is_hazardous, status").eq("id", batchId).single();
  if (!batch || batch.is_hazardous || batch.status === "discarded" || !(quantity > 0) || unitPrice < 0 || !["USD", "CDF"].includes(currency)) return;
  const { data: sold } = await supabase.from("recycling_sales").select("quantity").eq("batch_id", batchId);
  const alreadySold = (sold ?? []).reduce((sum, row) => sum + Number(row.quantity), 0);
  if (quantity > Number(batch.quantity) - alreadySold) return;
  const { error } = await supabase.from("recycling_sales").insert({
    batch_id: batchId, buyer: String(fd.get("buyer") ?? "") || null, quantity, unit_price: unitPrice,
    total: quantity * unitPrice, currency, sold_on: String(fd.get("sold_on") ?? new Date().toISOString().slice(0, 10)), recorded_by: session.userId,
  });
  if (!error && quantity + alreadySold >= Number(batch.quantity)) await supabase.from("recyclable_batches").update({ status: "sold" }).eq("id", batchId);
  revalidatePath("/admin/recyclage");
  revalidatePath("/admin");
}

export async function createVehicleMaintenance(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const vehicleId = String(fd.get("vehicle_id") ?? "");
  const kind = String(fd.get("kind") ?? "maintenance");
  const description = String(fd.get("description") ?? "").trim();
  const cost = fd.get("cost") ? Number(fd.get("cost")) : null;
  const currency = String(fd.get("currency") ?? "USD");
  if (!vehicleId || !description || !["maintenance", "breakdown", "part_replacement"].includes(kind) || (cost !== null && cost < 0)) return;
  const { error } = await supabase.from("vehicle_maintenance").insert({
    vehicle_id: vehicleId, kind, description, parts: String(fd.get("parts") ?? "") || null,
    cost, currency: cost === null ? null : currency, performed_on: String(fd.get("performed_on") ?? new Date().toISOString().slice(0, 10)), recorded_by: session.userId,
  });
  if (!error && kind === "breakdown") await supabase.from("vehicles").update({ status: "immobilized" }).eq("id", vehicleId);
  revalidatePath("/admin/tricycles");
}

export async function createFuelLog(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const vehicleId = String(fd.get("vehicle_id") ?? "");
  const liters = Number(fd.get("liters"));
  const cost = fd.get("cost") ? Number(fd.get("cost")) : null;
  const currency = String(fd.get("currency") ?? "USD");
  if (!vehicleId || !(liters > 0) || (cost !== null && cost < 0)) return;
  await supabase.from("fuel_logs").insert({
    vehicle_id: vehicleId, liters, cost, currency: cost === null ? null : currency,
    odometer_km: fd.get("odometer_km") ? Number(fd.get("odometer_km")) : null,
    filled_on: String(fd.get("filled_on") ?? new Date().toISOString().slice(0, 10)), recorded_by: session.userId,
  });
  revalidatePath("/admin/tricycles");
}

export async function updatePlanAdmin(fd: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  const price = Number(fd.get("price"));
  const currency = String(fd.get("currency") ?? "USD");
  if (!id || !name || price < 0 || !["USD", "CDF"].includes(currency)) return;
  await supabase.from("plans").update({
    name, description: String(fd.get("description") ?? "") || null, price, currency,
    frequency_label: String(fd.get("frequency_label") ?? "") || null,
    collections_per_month: fd.get("collections_per_month") ? Number(fd.get("collections_per_month")) : null,
    is_active: fd.get("is_active") === "on",
    renewal_terms: String(fd.get("renewal_terms") ?? "") || null,
    cancellation_terms: String(fd.get("cancellation_terms") ?? "") || null,
  }).eq("id", id);
  revalidatePath("/admin/parametres");
  revalidatePath("/");
}

export async function createPlanAdmin(fd: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const name = String(fd.get("name") ?? "").trim();
  const price = Number(fd.get("price"));
  const currency = String(fd.get("currency") ?? "USD");
  if (!name || price < 0 || !["USD", "CDF"].includes(currency)) return;
  await supabase.from("plans").insert({
    name, price, currency, description: String(fd.get("description") ?? "") || null,
    frequency_label: String(fd.get("frequency_label") ?? "") || null,
    collections_per_month: fd.get("collections_per_month") ? Number(fd.get("collections_per_month")) : null,
    is_active: true,
  });
  revalidatePath("/admin/parametres");
  revalidatePath("/");
}

export async function refundPayment(fd: FormData) {
  const session = await requireRole(["admin", "accountant"]);
  const supabase = await createClient();
  const paymentId = String(fd.get("payment_id") ?? "");
  const amount = Number(fd.get("amount"));
  const reason = String(fd.get("reason") ?? "").trim();
  const { data: payment } = await supabase.from("payments").select("id, amount, currency").eq("id", paymentId).single();
  if (!payment || !(amount > 0) || !reason) return;
  const { data: refunds } = await supabase.from("payment_refunds").select("amount").eq("payment_id", paymentId);
  const refunded = (refunds ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
  if (refunded + amount > Number(payment.amount)) return;
  await supabase.from("payment_refunds").insert({
    payment_id: paymentId, amount, currency: payment.currency, reason, recorded_by: session.userId,
  });
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
}

export async function saveAppSetting(fd: FormData) {
  const session = await requireRole(["super_admin"]);
  const supabase = await createClient();
  const key = String(fd.get("key") ?? "");
  const raw = String(fd.get("value") ?? "");
  const allowed = ["business_name", "business_phone", "business_email", "business_address", "business_timezone", "accepted_currencies", "collection_policy", "invoice_footer"];
  if (!allowed.includes(key)) return;
  let value: unknown = raw;
  if (key === "accepted_currencies") {
    const currencies = raw.split(",").map((v) => v.trim()).filter((v) => ["USD", "CDF"].includes(v));
    if (!currencies.length) return;
    value = currencies;
  }
  await supabase.from("app_settings").upsert({ key, value, updated_by: session.userId });
  revalidatePath("/admin/parametres");
}

export async function createRouteAdmin(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const routeDate = String(fd.get("route_date") ?? "");
  const agentId = String(fd.get("agent_id") ?? "") || null;
  const vehicleId = String(fd.get("vehicle_id") ?? "") || null;
  const zone = String(fd.get("zone") ?? "").trim() || null;
  if (!routeDate) return;
  const { data, error } = await supabase.from("routes").insert({
    route_date: routeDate, agent_id: agentId, vehicle_id: vehicleId, zone,
    status: "planned", created_by: session.userId,
  }).select("id").single();
  if (error || !data) return;
  const collectionIds = fd.getAll("collection_ids").map(String);
  if (collectionIds.length) {
    await supabase.from("route_stops").insert(collectionIds.map((collection_id, index) => ({
      route_id: data.id, collection_id, stop_order: index + 1,
    })));
    await supabase.from("collections").update({ route_id: data.id }).in("id", collectionIds);
  }
  revalidatePath("/admin/tournees");
  revalidatePath("/admin/collectes");
}

export async function createVehicle(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const code = String(fd.get("code") ?? "").trim();
  if (!code) return;
  const { error } = await supabase.from("vehicles").insert({
    code, brand: String(fd.get("brand") ?? "") || null, model: String(fd.get("model") ?? "") || null,
    plate: String(fd.get("plate") ?? "") || null, chassis_number: String(fd.get("chassis_number") ?? "") || null,
    capacity_kg: fd.get("capacity_kg") ? Number(fd.get("capacity_kg")) : null,
    acquired_on: String(fd.get("acquired_on") ?? "") || null,
    notes: String(fd.get("notes") ?? "") || null, status: "available",
  });
  if (!error) await supabase.from("audit_logs").insert({ table_name: "vehicles", action: "create", actor_id: session.userId, new_data: { code } });
  revalidatePath("/admin/tricycles");
}

export async function updateClientDetails(fd: FormData) {
  const session = await requireRole(["admin"]);
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const fullName = String(fd.get("full_name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  if (!id || fullName.length < 2) return;
  const { error } = await supabase.from("profiles").update({ full_name: fullName, phone: phone || null }).eq("id", id).eq("role", "customer");
  if (!error) await supabase.from("audit_logs").insert({ table_name: "profiles", record_id: id, action: "client_details_updated", actor_id: session.userId, new_data: { full_name: fullName, phone } });
  revalidatePath("/admin/clients");
}

export async function createPlotAdmin(fd: FormData) {
  const session = await requireRole(["admin", "manager"]);
  const supabase = await createClient();
  const ownerId = String(fd.get("owner_id") ?? "");
  const reference = String(fd.get("reference") ?? "").trim();
  const address = String(fd.get("address") ?? "").trim();
  if (!ownerId || reference.length < 1 || address.length < 3) return;
  const { error } = await supabase.from("plots").insert({
    owner_id: ownerId, reference, address,
    neighborhood: String(fd.get("neighborhood") ?? "") || null,
    commune: String(fd.get("commune") ?? "") || null,
    plot_type: String(fd.get("plot_type") ?? "household"),
    service_status: String(fd.get("service_status") ?? "pending"),
    access_instructions: String(fd.get("access_instructions") ?? "") || null,
  });
  if (!error) await supabase.from("audit_logs").insert({ table_name: "plots", action: "create", actor_id: session.userId, new_data: { owner_id: ownerId, reference, address } });
  revalidatePath("/admin/clients");
}


export async function setClientActiveStatus(fd: FormData) {
  const session = await requireRole(["admin"]);
  const supabase = await createClient();
  const id = String(fd.get("client_id") ?? "");
  const active = String(fd.get("active") ?? "") === "true";
  if (!id || id === session.userId) return;
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id).eq("role", "customer");
  if (!error) await supabase.from("audit_logs").insert({
    table_name: "profiles", record_id: id, action: active ? "client_reactivated" : "client_deactivated",
    actor_id: session.userId, new_data: { is_active: active },
  });
  revalidatePath("/admin/clients");
}

export async function permanentlyDeleteClient(fd: FormData) {
  const session = await requireRole(["super_admin"]);
  const id = String(fd.get("client_id") ?? "");
  if (!id || id === session.userId) return;
  const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !supabaseUrl) throw new Error("La suppression définitive nécessite SUPABASE_SECRET_KEY (clé secrète Supabase) dans les variables d’environnement.");
  const { createClient: createAdminClient } = await import("@supabase/supabase-js");
  const admin = createAdminClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const sessionClient = await createClient();
  const { data: client } = await sessionClient.from("profiles").select("id, full_name, role").eq("id", id).eq("role", "customer").maybeSingle();
  if (!client) return;

  const checks = await Promise.all([
    sessionClient.from("collections").select("id", { count: "exact", head: true }).eq("customer_id", id),
    sessionClient.from("payments").select("id", { count: "exact", head: true }).eq("customer_id", id),
    sessionClient.from("subscriptions").select("id", { count: "exact", head: true }).eq("customer_id", id),
    sessionClient.from("complaints").select("id", { count: "exact", head: true }).eq("customer_id", id),
    sessionClient.from("plots").select("id", { count: "exact", head: true }).eq("owner_id", id),
  ]);
  if (checks.some((result) => result.error || (result.count ?? 0) > 0)) {
    throw new Error("Suppression définitive refusée : ce client possède un historique de collectes, paiements, abonnements, réclamations ou parcelles. Désactivez plutôt son compte pour préserver les archives.");
  }

  await sessionClient.from("audit_logs").insert({
    table_name: "profiles", record_id: id, action: "client_permanently_deleted",
    actor_id: session.userId, old_data: { full_name: client.full_name, role: client.role },
  });
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw new Error("La suppression définitive a échoué : " + error.message);
  revalidatePath("/admin/clients");
}
