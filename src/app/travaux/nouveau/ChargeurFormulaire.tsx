"use client";

import dynamic from "next/dynamic";

// Le formulaire lit le brouillon local et utilise Uppy : rendu uniquement dans le navigateur.
export const ChargeurFormulaire = dynamic(
  () => import("./FormulaireTravail").then((m) => m.FormulaireTravail),
  {
    ssr: false,
    loading: () => <div className="h-96 animate-pulse bg-neutral-100" />,
  },
);
