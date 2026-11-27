import type { Metadata } from "next";
import { Suspense } from "react";
import { ChargementPage, PageTexte } from "@/components/vitrine/PageTexte";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <Suspense fallback={<ChargementPage />}>
      <PageTexte slug="contact" surTitre="Nous écrire" />
    </Suspense>
  );
}
