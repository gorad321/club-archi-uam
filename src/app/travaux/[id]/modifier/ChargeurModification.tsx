"use client";

import dynamic from "next/dynamic";

// Utilise Uppy (navigateur uniquement)
export const ChargeurModification = dynamic(
  () =>
    import("./FormulaireModification").then((m) => m.FormulaireModification),
  {
    ssr: false,
    loading: () => <div className="h-96 animate-pulse bg-neutral-100" />,
  },
);
