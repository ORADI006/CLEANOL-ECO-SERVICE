import Link from "next/link";
import { register } from "@/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";

export const metadata = { title: "Inscription | CLEANOL ECO SERVICE" };

export default function InscriptionPage() {
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="w-full max-w-md rounded-[32px] glass p-8">
        <Link href="/" className="mb-6 flex items-center gap-2 font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand font-bold text-black">CE</span>
          CLEANOL ECO SERVICE
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Créer un compte</h1>
        <p className="mt-1 text-sm text-white/60">Réservé aux clients (ménages et entreprises).</p>
        <ActionForm action={register} submitLabel="Créer mon compte" className="mt-6 grid gap-4">
          <Field label="Nom complet" name="full_name" />
          <Field label="Téléphone" name="phone" type="tel" />
          <Field label="Adresse e-mail" name="email" type="email" />
          <Field label="Mot de passe (8 caractères minimum)" name="password" type="password" />
        </ActionForm>
        <p className="mt-6 text-center text-sm text-white/60">
          Déjà inscrit ?{" "}
          <Link href="/connexion" className="font-medium text-brand">
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}
