import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

export const inputCls =
  "w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder-white/40 outline-none focus:border-brand focus:ring-2 focus:ring-brand/40";

export function Field({
  label,
  name,
  type = "text",
  required = true,
  placeholder,
  defaultValue,
  step,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  step?: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm text-white/70">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        step={step}
        className={inputCls}
      />
    </label>
  );
}

export function SelectField({
  label,
  name,
  options,
  required = true,
  emptyLabel,
}: {
  label: string;
  name: string;
  options: { value: string; label: string }[];
  required?: boolean;
  emptyLabel?: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm text-white/70">
      {label}
      <select name={name} required={required} defaultValue="" className={inputCls}>
        <option value="" className="text-black">
          {emptyLabel ?? "Choisir…"}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value} className="text-black">
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Card({
  title,
  icon,
  children,
  className = "",
}: {
  title?: string;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[28px] glass p-5 md:p-6 ${className}`}>
      {title && (
        <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold">
          {icon && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
              <Icon name={icon} className="h-[18px] w-[18px]" />
            </span>
          )}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-white/60">{subtitle}</p>}
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" }) {
  const tones = {
    neutral: "bg-white/10 text-white/80",
    good: "bg-brand/20 text-brand",
    warn: "bg-orange-400/20 text-orange-300",
    bad: "bg-red-500/20 text-red-300",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function DataTable({
  columns,
  rows,
  empty = "Aucune donnée pour le moment.",
}: {
  columns: { label: string }[];
  rows: ReactNode[][];
  empty?: string;
}) {
  if (rows.length === 0) {
    return <p className="rounded-2xl bg-white/5 px-4 py-8 text-center text-white/50">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead className="text-white/50">
          <tr>
            {columns.map((c) => (
              <th key={c.label} className="px-3 py-2 font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} className="px-3 py-3 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
