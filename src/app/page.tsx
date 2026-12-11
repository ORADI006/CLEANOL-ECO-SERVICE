const steps = [
  {
    n: "1",
    title: "Vous vous abonnez",
    text: "Choisissez une formule et enregistrez votre parcelle en quelques minutes.",
  },
  {
    n: "2",
    title: "Nous planifions",
    text: "Votre collecte est programmée et affectée à une équipe et à un tricycle.",
  },
  {
    n: "3",
    title: "Vous êtes informé",
    text: "Suivez vos collectes, vos paiements et vos reçus depuis votre espace client.",
  },
];

const plans = [
  { name: "Essentielle", price: "10", featured: false },
  { name: "Standard", price: "18", featured: true },
  { name: "Premium", price: "30", featured: false },
];

const tabs = [
  { label: "Accueil", href: "#accueil", d: "M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { label: "Services", href: "#services", d: "M5 12l4 4L19 6" },
  { label: "Tarifs", href: "#formules", d: "M12 3v18M16 7.5c0-1.4-1.8-2.5-4-2.5s-4 1.1-4 2.5S9.8 10 12 10s4 1.1 4 2.5-1.8 2.5-4 2.5-4-1.1-4-2.5" },
  { label: "Contact", href: "#contact", d: "M4 5h16v11H8l-4 4z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="pb-32 md:pb-12">
      {/* Barre de navigation flottante, style iOS */}
      <header className="sticky top-3 z-20 mx-auto mt-3 flex max-w-5xl items-center justify-between rounded-full glass px-5 py-2.5">
        <a href="#accueil" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-sm font-bold text-black">CE</span>
          <span>CLEANOL ECO SERVICE</span>
        </a>
        <nav className="hidden items-center gap-6 text-sm text-white/70 md:flex">
          <a href="#services" className="hover:text-white">Services</a>
          <a href="#formules" className="hover:text-white">Tarifs</a>
          <a href="#contact" className="hover:text-white">Contact</a>
        </nav>
        <a href="/connexion" className="press mr-2 rounded-full px-3 py-1.5 text-sm text-white/80">Connexion</a><a href="/inscription" className="press rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-black">
          S&apos;abonner
        </a>
      </header>

      {/* Hero */}
      <main id="accueil" className="mx-auto max-w-5xl px-5">
        <section className="py-20 text-center md:py-28">
          <span className="inline-block rounded-full glass px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-brand">
            Lubumbashi
          </span>
          <h1 className="mt-6 text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
            Des parcelles plus propres,<br />
            <span className="text-brand">une ville plus responsable.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/65">
            Collecte de déchets ménagers, organisée et fiable, pour les ménages et les entreprises.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href="/inscription" className="press rounded-full bg-white px-7 py-3.5 font-semibold text-black">
              S&apos;abonner
            </a>
            <a href="#services" className="press rounded-full glass px-7 py-3.5 font-semibold">
              Découvrir nos services
            </a>
          </div>
        </section>

        {/* Comment ça marche */}
        <section id="services" className="scroll-mt-24 py-10">
          <h2 className="text-3xl font-bold tracking-tight">Comment ça marche</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map((s) => (
              <article key={s.n} className="rounded-[28px] glass p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand/20 text-lg font-bold text-brand">
                  {s.n}
                </span>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-white/65">{s.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Formules */}
        <section id="formules" className="scroll-mt-24 py-10">
          <h2 className="text-3xl font-bold tracking-tight">Nos formules</h2>
          <p className="mt-2 text-white/60">Tarifs provisoires, en cours de validation.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {plans.map((p) => (
              <article
                key={p.name}
                className={`rounded-[28px] p-6 ${p.featured ? "glass-green" : "glass"}`}
              >
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="mt-4 text-5xl font-bold tracking-tight">
                  {p.price} <span className="text-xl font-medium text-white/60">USD / mois</span>
                </p>
                <p className="mt-3 text-sm text-white/60">Fréquence et services inclus : à confirmer.</p>
                <a
                  href="#contact"
                  className={`press mt-6 block rounded-full py-3 text-center font-semibold ${
                    p.featured ? "bg-white text-black" : "bg-white/10"
                  }`}
                >
                  Choisir
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-24 py-10">
          <div className="rounded-[32px] glass-white p-8 text-center md:p-12">
            <h2 className="text-3xl font-bold tracking-tight">Prêt à rejoindre CLEANOL ECO SERVICE ?</h2>
            <p className="mx-auto mt-3 max-w-md text-black/60">
              Les coordonnées de l&apos;entreprise seront ajoutées ici.
            </p>
            <a href="#formules" className="press mt-6 inline-block rounded-full bg-black px-7 py-3.5 font-semibold text-white">
              S&apos;abonner
            </a>
          </div>
        </section>

        <footer className="py-8 text-center text-sm text-white/40">
          © CLEANOL ECO SERVICE, Lubumbashi
        </footer>
      </main>

      {/* Barre d'onglets mobile, style iOS */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-4 bottom-4 z-30 flex justify-around rounded-[28px] glass px-2 py-2 md:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabs.map((t) => (
          <a key={t.label} href={t.href} className="press flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] text-white/70 active:text-brand">
            <Icon d={t.d} />
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
