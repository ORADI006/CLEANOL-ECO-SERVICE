import { createExpense } from "@/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { Card, DataTable, Field, PageTitle, SelectField } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { dateFr, formatTotals, money, monthStartLubumbashi, sumByCurrency, todayLubumbashi } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { singleRelation } from "@/lib/supabase/relations";

export const metadata = { title: "Dépenses | CLEANOL ECO SERVICE" };

export default async function DepensesPage() {
  const session = await requireRole(["admin", "manager", "accountant"]);
  const canWrite = ["admin", "accountant"].includes(session.profile.role);
  const supabase = await createClient();
  const [{ data: expenses }, { data: cats }] = await Promise.all([
    supabase
      .from("expenses")
      .select("id, amount, currency, spent_on, description, reference, expense_categories(name)")
      .order("spent_on", { ascending: false })
      .limit(100),
    supabase.from("expense_categories").select("id, name").order("name"),
  ]);
  const monthStart = monthStartLubumbashi();
  const monthTotal = sumByCurrency((expenses ?? []).filter((e) => e.spent_on >= monthStart));

  return (
    <>
      <PageTitle title="Dépenses" subtitle={`Total du mois : ${formatTotals(monthTotal)} (par devise, sans conversion)`} />
      <div className={canWrite ? "grid gap-6 xl:grid-cols-[1fr_22rem]" : ""}>
        <Card title="Historique">
          <DataTable
            columns={[{ label: "Date" }, { label: "Catégorie" }, { label: "Description" }, { label: "Référence" }, { label: "Montant" }]}
            rows={(expenses ?? []).map((e) => [
              dateFr(e.spent_on),
              singleRelation(e.expense_categories)?.name ?? "—",
              e.description ?? "—",
              e.reference ?? "—",
              money(e.amount, e.currency),
            ])}
            empty="Aucune dépense enregistrée."
          />
        </Card>
        {canWrite && (
          <Card title="Nouvelle dépense">
            <ActionForm action={createExpense} submitLabel="Enregistrer">
              <SelectField label="Catégorie" name="category_id" options={(cats ?? []).map((c) => ({ value: c.id, label: c.name }))} />
              <Field label="Montant" name="amount" type="number" step="0.01" />
              <SelectField label="Devise" name="currency" options={[{ value: "USD", label: "USD" }, { value: "CDF", label: "CDF" }]} />
              <Field label="Date" name="spent_on" type="date" defaultValue={todayLubumbashi()} />
              <Field label="Description" name="description" required={false} />
              <Field label="Référence / justificatif" name="reference" required={false} />
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
