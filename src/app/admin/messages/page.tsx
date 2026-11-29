import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { basculerMessageTraite } from "@/app/actions/contact";
import { BoutonSupprimerMessage } from "./BoutonSupprimerMessage";

export const metadata: Metadata = { title: "Messages" };

type MessageContact = {
  id: string;
  cree_le: string;
  nom: string;
  email: string;
  objet: string;
  message: string;
  traite: boolean;
  traite_le: string | null;
};

export default function PageMessages({
  searchParams,
}: PageProps<"/admin/messages">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

const quand = (d: string) =>
  new Date(d).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/admin/messages">["searchParams"];
}) {
  await exigerAdmin();
  const { vue } = await searchParams;
  const traites = vue === "traites";
  const supabase = await createClient();
  const [{ data }, { count: nbNouveaux }] = await Promise.all([
    supabase
      .from("messages_contact")
      .select("id, cree_le, nom, email, objet, message, traite, traite_le")
      .eq("traite", traites)
      .order("cree_le", { ascending: false })
      .limit(200),
    supabase
      .from("messages_contact")
      .select("id", { count: "exact", head: true })
      .eq("traite", false),
  ]);
  const messages = (data ?? []) as MessageContact[];

  const onglet = (actif: boolean) =>
    `-mb-px border-b-2 px-3 py-2 ${
      actif
        ? "border-neutral-900 font-medium"
        : "border-transparent text-neutral-500 hover:text-neutral-900"
    }`;

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Messages envoyés depuis la page Contact. Pour répondre, clique sur
        l&apos;adresse e-mail, puis marque le message comme traité.
      </p>

      <nav className="mt-6 flex gap-2 border-b border-neutral-200 text-sm">
        <Link href="/admin/messages" className={onglet(!traites)}>
          À traiter{nbNouveaux ? ` (${nbNouveaux})` : ""}
        </Link>
        <Link href="/admin/messages?vue=traites" className={onglet(traites)}>
          Traités
        </Link>
      </nav>

      {messages.length === 0 ? (
        <p className="mt-8 border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          {traites ? "Aucun message traité." : "Aucun message à traiter."}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {messages.map((m) => (
            <li key={m.id} className="border border-neutral-200 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{m.objet}</p>
                <p className="text-xs text-neutral-500">{quand(m.cree_le)}</p>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                {m.nom} ·{" "}
                <a
                  href={`mailto:${m.email}?subject=${encodeURIComponent(`Re : ${m.objet}`)}`}
                  className="underline underline-offset-4"
                >
                  {m.email}
                </a>
              </p>
              <p className="mt-4 whitespace-pre-line text-[15px] text-neutral-800">
                {m.message}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                <form action={basculerMessageTraite}>
                  <input type="hidden" name="id" value={m.id} />
                  <input
                    type="hidden"
                    name="traite"
                    value={m.traite ? "0" : "1"}
                  />
                  <button
                    type="submit"
                    className={
                      m.traite
                        ? "border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100"
                        : "bg-neutral-900 px-3 py-1.5 text-white hover:bg-neutral-700"
                    }
                  >
                    {m.traite ? "Remettre à traiter" : "Marquer comme traité"}
                  </button>
                </form>
                {m.traite && m.traite_le && (
                  <span className="text-neutral-500">
                    Traité le {quand(m.traite_le)}
                  </span>
                )}
                <BoutonSupprimerMessage id={m.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
