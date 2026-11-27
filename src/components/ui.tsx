import type { ComponentProps, ReactNode } from "react";

export function Champ({
  label,
  aide,
  ...props
}: ComponentProps<"input"> & { label: string; aide?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-neutral-800">
        {label}
      </span>
      <input
        {...props}
        className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-[15px] outline-none transition focus:border-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-500"
      />
      {aide && (
        <span className="mt-1.5 block text-xs text-neutral-500">{aide}</span>
      )}
    </label>
  );
}

export function ChampSelect({
  label,
  children,
  ...props
}: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-neutral-800">
        {label}
      </span>
      <select
        {...props}
        className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-[15px] outline-none transition focus:border-neutral-900"
      >
        {children}
      </select>
    </label>
  );
}

export function Bouton({
  children,
  variante = "plein",
  ...props
}: ComponentProps<"button"> & { variante?: "plein" | "contour" }) {
  const styles =
    variante === "plein"
      ? "bg-neutral-900 text-white hover:bg-neutral-700"
      : "border border-neutral-900 text-neutral-900 hover:bg-neutral-100";
  return (
    <button
      {...props}
      className={`inline-flex w-full items-center justify-center px-4 py-3 text-sm font-medium tracking-wide transition disabled:cursor-wait disabled:opacity-60 ${styles} ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Message({
  type,
  children,
}: {
  type: "erreur" | "succes" | "info";
  children: ReactNode;
}) {
  const styles = {
    erreur: "border-red-300 bg-red-50 text-red-800",
    succes: "border-emerald-300 bg-emerald-50 text-emerald-800",
    info: "border-neutral-300 bg-neutral-50 text-neutral-700",
  }[type];
  return (
    <p
      role={type === "erreur" ? "alert" : "status"}
      className={`border px-3 py-2.5 text-sm ${styles}`}
    >
      {children}
    </p>
  );
}

export function CarteFormulaire({
  titre,
  sousTitre,
  children,
}: {
  titre: string;
  sousTitre?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{titre}</h1>
      {sousTitre && <p className="mt-2 text-neutral-600">{sousTitre}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}
