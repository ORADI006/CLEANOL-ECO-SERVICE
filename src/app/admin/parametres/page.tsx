import { createPlanAdmin, saveAppSetting, updatePlanAdmin } from "@/actions/admin";
import { Card, Field, PageTitle, SelectField, inputCls } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Paramètres | CLEANOL ECO SERVICE" };

export default async function ParametresPage() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const [{data:plans},{data:settings}] = await Promise.all([
    supabase.from("plans").select("*").order("sort_order"),
    supabase.from("app_settings").select("key,value").order("key"),
  ]);
  const settingMap = new Map((settings??[]).map(s=>[s.key,s.value]));
  const setting=(key:string)=>{const v=settingMap.get(key);return typeof v==="string"?v:v==null?"":JSON.stringify(v);};
  return <>
    <PageTitle title="Paramètres généraux" subtitle="Configuration réservée au Super Administrateur."/>
    <div className="grid gap-3 md:grid-cols-2">
      {[
        ["business_name","Nom de l'entreprise"],["business_phone","Téléphone"],["business_email","E-mail"],["business_address","Adresse"],
        ["business_timezone","Fuseau horaire"],["invoice_footer","Pied de page des reçus"],
      ].map(([key,label])=><Card key={key}><form action={saveAppSetting} className="grid gap-2"><input type="hidden" name="key" value={key}/><label className="text-sm text-white/70">{label}<input name="value" defaultValue={setting(key)} className={inputCls}/></label><button className="rounded-full bg-white/10 px-3 py-2 text-sm">Enregistrer</button></form></Card>)}
    </div>
    <Card title="Devises acceptées" className="mt-5">
      <form action={saveAppSetting} className="flex flex-wrap items-center gap-3"><input type="hidden" name="key" value="accepted_currencies"/><input name="value" defaultValue={setting("accepted_currencies").replace(/[\[\]"]/g,"")} className={inputCls}/><button className="rounded-full bg-brand px-4 py-3 font-semibold text-black">Enregistrer</button></form>
      <p className="mt-2 text-xs text-white/40">Saisir les devises séparées par une virgule, par exemple USD,CDF.</p>
    </Card>
    <Card title="Formules d'abonnement" className="mt-5">
      <div className="grid gap-4">
        {(plans??[]).map(p=><form key={p.id} action={updatePlanAdmin} className="grid gap-3 rounded-2xl border border-white/10 p-4 md:grid-cols-2">
          <input type="hidden" name="id" value={p.id}/>
          <Field label="Nom" name="name" defaultValue={p.name}/>
          <div className="grid grid-cols-2 gap-2"><Field label="Prix" name="price" type="number" step="0.01" defaultValue={String(p.price)}/><label className="grid gap-1.5 text-sm text-white/70">Devise<select name="currency" defaultValue={p.currency} className={inputCls}><option value="USD" className="text-black">USD</option><option value="CDF" className="text-black">CDF</option></select></label></div>
          <Field label="Description" name="description" required={false} defaultValue={p.description??""}/>
          <Field label="Fréquence" name="frequency_label" required={false} defaultValue={p.frequency_label??""}/>
          <Field label="Collectes par mois" name="collections_per_month" type="number" required={false} defaultValue={p.collections_per_month?String(p.collections_per_month):""}/>
          <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="is_active" defaultChecked={p.is_active}/> Formule active</label>
          <button className="rounded-full bg-white/10 px-4 py-2 text-sm md:col-span-2">Enregistrer cette formule</button>
        </form>)}
      </div>
      <form action={createPlanAdmin} className="mt-5 grid gap-3 rounded-2xl border border-brand/30 p-4 md:grid-cols-3">
        <Field label="Nouvelle formule" name="name"/><Field label="Prix" name="price" type="number" step="0.01"/><SelectField label="Devise" name="currency" options={[{value:"USD",label:"USD"},{value:"CDF",label:"CDF"}]}/>
        <Field label="Description" name="description" required={false}/><Field label="Fréquence" name="frequency_label" required={false}/><Field label="Collectes / mois" name="collections_per_month" type="number" required={false}/>
        <button className="rounded-full bg-brand px-4 py-3 font-semibold text-black md:col-span-3">Créer la formule</button>
      </form>
    </Card>
  </>;
}
