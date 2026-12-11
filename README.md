# OL ECO SERVICE

Application Next.js de gestion des collectes à Lubumbashi, avec Supabase pour
l'authentification et les données.

## Mise en service de Supabase

### 1. Créer le projet

Créez un projet sur [supabase.com](https://supabase.com/) et attendez la fin de
son initialisation.

### 2. Créer les tables et les règles de sécurité

Dans le tableau de bord Supabase, ouvrez **SQL Editor** et exécutez, dans cet
ordre, le contenu de :

1. `supabase/migrations/20261023000001_schema.sql`
2. `supabase/migrations/20261023000002_rls.sql`

Ces migrations créent le schéma, les règles RLS, les fonctions et les données
de départ (formules et catégories de dépenses). Les prix initiaux des formules
sont provisoires et doivent être vérifiés avant la mise en production.

### 3. Configurer les clés de l'application

Copiez le fichier d'exemple :

```powershell
Copy-Item .env.example .env.local
```

Dans **Project Settings > API** du tableau de bord, copiez l'URL du projet et sa
clé publique (*Publishable key*) dans `.env.local` :

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=votre-cle-publique
```

La clé publique est prévue pour être utilisée par l'application avec les
politiques RLS activées. Ne mettez jamais une clé `service_role` ou une clé
secrète dans une variable `NEXT_PUBLIC_*`, dans le code source ou dans Git.
Redémarrez le serveur Next.js après avoir modifié `.env.local`.

### 4. Créer le premier administrateur

Inscrivez-vous via `/inscription`, puis confirmez l'adresse e-mail si la
confirmation est activée. Dans le SQL Editor Supabase, remplacez l'adresse
ci-dessous par celle du compte créé et exécutez :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id
  from auth.users
  where lower(email) = lower('admin@exemple.com')
);
```

Les inscriptions publiques créent uniquement des comptes clients. Depuis
**Administration > Utilisateurs**, l'administrateur peut ensuite attribuer les
rôles `manager`, `agent`, `accountant` ou `customer` et désactiver un compte.

### 5. Démarrer l'application

Dans PowerShell, utilisez `npm.cmd` si la politique d'exécution bloque
`npm.ps1` :

```powershell
npm.cmd install
npm.cmd run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000). Les espaces privés sont
accessibles après connexion selon le rôle du compte.

## Fonctionnalités présentes

- Connexion, inscription client et redirection selon le rôle.
- Administration des clients, abonnements, collectes, paiements saisis,
  tricycles, dépenses, recyclage, réclamations et utilisateurs.
- Espace client pour les parcelles, demandes d'abonnement, collectes,
  historique des paiements et réclamations.
- Espace agent pour consulter les collectes affectées et mettre à jour leur
  résultat.
- Contrôle des rôles côté serveur et règles Row Level Security dans Supabase.

Les paiements sont enregistrés manuellement par un membre autorisé ; aucun
prestataire de paiement en ligne (Mobile Money ou autre) n'est intégré.
