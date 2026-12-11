import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Adresse e-mail invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Nom complet requis"),
  phone: z.string().trim().min(6, "Numéro de téléphone requis"),
  email: z.string().email("Adresse e-mail invalide"),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
});

const currency = z.enum(["USD", "CDF"], { message: "Devise invalide" });
const uuid = z.string().uuid("Identifiant invalide");
const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide");

export const paymentSchema = z.object({
  subscription_id: uuid,
  amount: z.coerce.number({ message: "Montant invalide" }).positive("Le montant doit être positif"),
  currency,
  method: z.enum(["cash", "mobile_money", "bank", "other"], { message: "Moyen de paiement invalide" }),
  transaction_ref: optionalText,
  notes: optionalText,
});

export const activationSchema = z
  .object({ id: uuid, start_date: dateStr, end_date: dateStr })
  .refine((v) => v.end_date >= v.start_date, {
    message: "La date de fin doit suivre la date de début",
  });

export const collectionSchema = z.object({
  plot_id: uuid,
  scheduled_date: dateStr,
  time_slot: z.enum(["morning", "afternoon", "evening", ""]).transform((v) => (v === "" ? null : v)),
  reason: z.enum(["scheduled", "one_off", "retry"]),
  agent_id: optionalText,
  vehicle_id: optionalText,
});

export const expenseSchema = z.object({
  category_id: uuid,
  amount: z.coerce.number({ message: "Montant invalide" }).positive("Le montant doit être positif"),
  currency,
  spent_on: dateStr,
  description: optionalText,
  reference: optionalText,
});

export const plotSchema = z.object({
  reference: z.string().trim().min(1, "Référence requise"),
  address: z.string().trim().min(3, "Adresse requise"),
  neighborhood: optionalText,
  commune: optionalText,
  access_instructions: optionalText,
});

export const complaintSchema = z.object({
  subject: z.string().trim().min(3, "Sujet requis"),
  description: z.string().trim().min(10, "Décrivez le problème (10 caractères minimum)"),
  plot_id: optionalText,
});

export const roleSchema = z.object({
  id: uuid,
  role: z.enum(["super_admin", "admin", "manager", "agent", "accountant", "customer"]),
  is_active: z.enum(["true", "false"]).transform((v) => v === "true"),
});
