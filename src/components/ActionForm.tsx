"use client";

import { useActionState } from "react";
import type { FormState } from "@/actions/auth";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function ActionForm({
  action,
  submitLabel,
  children,
  className = "grid gap-3",
  variant = "primary",
}: {
  action: Action;
  submitLabel: string;
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "white";
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <p role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-sm text-red-200">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="rounded-2xl border border-brand/40 bg-brand/15 px-4 py-2.5 text-sm text-brand">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`press rounded-full px-6 py-3 font-semibold disabled:opacity-50 ${
          variant === "white" ? "bg-white text-black" : "bg-brand text-black"
        }`}
      >
        {pending ? "Patientez…" : submitLabel}
      </button>
    </form>
  );
}
