import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { estSlugPage, PAGES_VITRINE } from "@/lib/vitrine";
import { FormulairePage } from "./FormulairePage";

export const metadata: Metadata = { title: "Modifier une page" };

export default function PageModifierPage({
  params,
}: PageProps<"/admin/vitrine/pages/[slug]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-neutral-100" />}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({
  params,
}: {
  params: PageProps<"/admin/vitrine/pages/[slug]">["params"];
}) {
  await exigerAdmin();
  const { slug } = await params;
  if (!estSlugPage(slug)) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("pages_vitrine")
    .select("titre, contenu")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) notFound();

  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/vitrine"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Vitrine
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          Modifier « {data.titre as string} »
        </h1>
        <Link
          href={PAGES_VITRINE[slug].chemin}
          className="text-sm underline underline-offset-4"
        >
          Voir la page
        </Link>
      </div>
      <div className="mt-6">
        <FormulairePage
          slug={slug}
          titre={data.titre as string}
          contenu={data.contenu as string}
        />
      </div>
    </div>
  );
}
