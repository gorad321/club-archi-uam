"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { formaterTaille } from "@/lib/fichiers";
import { SEUIL_LOURD_OCTETS, typeVisionneuse } from "@/lib/visionneuse";

const attente = () => (
  <div className="flex h-full items-center justify-center text-sm text-neutral-500">
    Préparation de la visionneuse…
  </div>
);
// Chargées à la demande : three.js, MapLibre, etc. ne pèsent que sur cette page.
const VueImage = dynamic(() => import("./VueImage"), {
  ssr: false,
  loading: attente,
});
const VuePdf = dynamic(() => import("./VuePdf"), {
  ssr: false,
  loading: attente,
});
const Vue3D = dynamic(() => import("./Vue3D"), {
  ssr: false,
  loading: attente,
});
const VueDxf = dynamic(() => import("./VueDxf"), {
  ssr: false,
  loading: attente,
});
const VueCarte = dynamic(() => import("./VueCarte"), {
  ssr: false,
  loading: attente,
});

export function Visionneuse({
  id,
  nom,
  extension,
  taille,
}: {
  id: string;
  nom: string;
  extension: string;
  taille: number;
}) {
  const type = typeVisionneuse(extension);
  const lourd =
    type !== "image" && type !== "pdf" && taille > SEUIL_LOURD_OCTETS;
  const [confirme, setConfirme] = useState(false);

  if (lourd && !confirme) {
    return (
      <div className="flex h-full items-center justify-center bg-neutral-100 p-6">
        <div className="max-w-md bg-white p-6 text-sm ring-1 ring-neutral-200">
          <p className="font-medium">
            Fichier volumineux ({formaterTaille(taille)})
          </p>
          <p className="mt-2 text-neutral-600">
            Le navigateur doit le charger en entier pour l&apos;afficher : ça
            peut prendre du temps et ralentir un ordinateur modeste.
          </p>
          <button
            onClick={() => setConfirme(true)}
            className="mt-4 bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700"
          >
            Afficher quand même
          </button>
        </div>
      </div>
    );
  }

  switch (type) {
    case "image":
      return <VueImage id={id} />;
    case "pdf":
      return <VuePdf id={id} nom={nom} />;
    case "3d":
      return <Vue3D id={id} extension={extension} />;
    case "dxf":
      return <VueDxf id={id} extension={extension} />;
    case "carte":
      return <VueCarte id={id} extension={extension} />;
    default:
      return (
        <div className="flex h-full items-center justify-center text-sm text-neutral-500">
          Ce format ne peut pas être affiché dans le navigateur.
        </div>
      );
  }
}
