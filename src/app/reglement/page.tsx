import type { Metadata } from "next";
import { Suspense } from "react";
import { ChargementPage, PageTexte } from "@/components/vitrine/PageTexte";

export const metadata: Metadata = { title: "Règlement" };

export default function Page() {
  return (
    <Suspense fallback={<ChargementPage />}>
      <PageTexte slug="reglement" surTitre="Règles d'utilisation" />
    </Suspense>
  );
}
