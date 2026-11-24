"use client";

import { useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

// Uppy utilise le navigateur (IndexedDB, fichiers) : pas de rendu serveur.
const EnvoiFichiers = dynamic(() => import("@/components/EnvoiFichiers").then((m) => m.EnvoiFichiers), {
  ssr: false,
  loading: () => <div className="h-[380px] animate-pulse bg-neutral-100" />,
});

export function ZoneEnvoiTest() {
  const router = useRouter();
  const surEnvoi = useCallback(() => router.refresh(), [router]);
  return <EnvoiFichiers onFichierEnvoye={surEnvoi} />;
}
