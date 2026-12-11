import Link from "next/link";
import { login } from "@/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const metadata = { title: "Connexion | CLEANOL ECO SERVICE" };

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="w-full max-w-md rounded-[32px] glass p-8">
        <Link href="/" className="mb-6 flex items-center gap-2 font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand font-bold text-black">CE</span>
          CLEANOL ECO SERVICE
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Connexion</h1>
        {!isSupabaseConfigured() && (
          <p className="mt-4 rounded-2xl border border-orange-400/40 bg-orange-400/15 p-3 text-sm text-orange-200">
            Supabase n&apos;est pas encore configuré : renseignez les clés dans le fichier .env.local.
          </p>
        )}
        {erreur === "inactif" && (
          <p className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/15 p-3 text-sm text-red-200">
            Ce compte est désactivé.
          </p>
        )}
        <ActionForm action={login} submitLabel="Se connecter" className="mt-6 grid gap-4">
          <Field label="Adresse e-mail" name="email" type="email" />
          <Field label="Mot de passe" name="password" type="password" />
        </ActionForm>
        <p className="mt-6 text-center text-sm text-white/60">
          Pas encore de compte ?{" "}
          <Link href="/inscription" className="font-medium text-brand">
            Créer un compte client
          </Link>
        </p>
      </div>
    </main>
  );
}
