import type { Metadata } from "next";
import { Suspense } from "react";
import { ChargementPage, PageTexte } from "@/components/vitrine/PageTexte";

export const metadata: Metadata = { title: "Comment contribuer" };

export default function Page() {
  return (
    <Suspense fallback={<ChargementPage />}>
      <PageTexte slug="comment-contribuer" surTitre="Proposer un travail" />
    </Suspense>
  );
}
