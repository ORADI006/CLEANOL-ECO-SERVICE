"use client";

import { useState } from "react";
import { setClientActiveStatus, permanentlyDeleteClient } from "@/actions/admin";

type Props = { id: string; name: string; active: boolean; canDeletePermanently: boolean };

export function ClientActions({ id, name, active, canDeletePermanently }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={setClientActiveStatus}>
        <input type="hidden" name="client_id" value={id} />
        <input type="hidden" name="active" value={String(!active)} />
        <button type="submit" className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted">
          {active ? "Désactiver" : "Réactiver"}
        </button>
      </form>
      {canDeletePermanently && (
        <>
          {!confirmDelete ? (
            <button type="button" onClick={() => setConfirmDelete(true)} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50">
              Supprimer définitivement
            </button>
          ) : (
            <form action={permanentlyDeleteClient} onSubmit={(event) => {
              if (!window.confirm("Supprimer définitivement le compte de " + name + " ? Cette action est irréversible. Les clients ayant un historique opérationnel seront protégés.")) event.preventDefault();
            }} className="flex items-center gap-2">
              <input type="hidden" name="client_id" value={id} />
              <button type="submit" className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white">Confirmer</button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-lg border px-3 py-1.5 text-xs">Annuler</button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
