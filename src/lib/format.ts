export const TZ = "Africa/Lubumbashi";

export function money(amount: number | string, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(Number(amount));
}

export function dateFr(value?: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, dateStyle: "medium" }).format(
    new Date(value),
  );
}

export function dateTimeFr(value?: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

// Date du jour à Lubumbashi au format AAAA-MM-JJ
export function todayLubumbashi(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function monthStartLubumbashi(): string {
  return todayLubumbashi().slice(0, 8) + "01";
}

// Somme par devise : on ne mélange JAMAIS USD et CDF sans taux enregistré.
export function sumByCurrency(
  rows: { amount: number | string; currency: string | null }[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const r of rows) {
    if (!r.currency) continue;
    totals[r.currency] = (totals[r.currency] ?? 0) + Number(r.amount);
  }
  return totals;
}

export function formatTotals(totals: Record<string, number>): string {
  const entries = Object.entries(totals);
  if (entries.length === 0) return "0";
  return entries.map(([cur, n]) => money(n, cur)).join(" + ");
}

export const statusLabels: Record<string, string> = {
  pending: "En attente",
  active: "Actif",
  suspended: "Suspendu",
  expired: "Expiré",
  cancelled: "Résilié",
  planned: "Planifiée",
  assigned: "Affectée",
  in_progress: "En cours",
  completed: "Terminée",
  missed: "Manquée",
  postponed: "Reportée",
  available: "Disponible",
  on_route: "En tournée",
  maintenance: "En maintenance",
  immobilized: "Immobilisé",
  open: "Ouverte",
  resolved: "Résolue",
  closed: "Clôturée",
  collected: "Collecté",
  sorted: "Trié",
  sold: "Vendu",
  discarded: "Écarté",
};

// Supabase renvoie parfois une relation sous forme de liste : on prend le premier élément.
export function one<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : (value ?? undefined);
}
