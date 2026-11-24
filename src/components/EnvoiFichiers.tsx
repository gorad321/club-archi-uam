"use client";

import { useEffect, useState } from "react";
import Uppy, { type Meta, type UppyFile } from "@uppy/core";
import AwsS3, { type AwsBody } from "@uppy/aws-s3";
import GoldenRetriever from "@uppy/golden-retriever";
import Dashboard from "@uppy/react/dashboard";
import French from "@uppy/locales/lib/fr_FR";
import {
  EXTENSIONS_ACCEPTEES,
  SEUIL_MULTIPART_OCTETS,
  TAILLE_MAX_OCTETS,
  TAILLE_MORCEAU_OCTETS,
} from "@/lib/fichiers";

import "@uppy/core/css/style.min.css";
import "@uppy/dashboard/css/style.min.css";

export type FichierEnvoye = { cle: string; nom: string; taille: number; typeMime: string };

type Props = {
  /** Appelé pour chaque fichier arrivé sur Backblaze. */
  onFichierEnvoye?: (f: FichierEnvoye) => void;
  hauteur?: number;
};

async function signerRequete(request: unknown) {
  const res = await fetch("/api/envois/signer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.erreur ?? "Signature refusée");
  return data;
}

function creerUppy() {
  return new Uppy<Meta, AwsBody>({
    id: "envoi-club-archi",
    locale: French,
    autoProceed: false,
    restrictions: {
      maxFileSize: TAILLE_MAX_OCTETS,
      allowedFileTypes: EXTENSIONS_ACCEPTEES,
    },
  })
    .use(AwsS3, {
      // Petits fichiers : un seul envoi. Gros fichiers : morceaux de 10 Mo,
      // renvoyés automatiquement si la connexion coupe.
      shouldUseMultipart: (file) => (file.size ?? 0) > SEUIL_MULTIPART_OCTETS,
      getChunkSize: () => TAILLE_MORCEAU_OCTETS,
      limit: 3,
      allowedMetaFields: false,
      signRequest: signerRequete,
    })
    // Garde l'état de l'envoi si l'onglet se ferme ; il suffit de rouvrir la page.
    .use(GoldenRetriever, { expires: 24 * 60 * 60 * 1000 });
}

export function EnvoiFichiers({ onFichierEnvoye, hauteur = 380 }: Props) {
  const [uppy] = useState(creerUppy);

  useEffect(() => {
    const surSucces = (file: UppyFile<Meta, AwsBody> | undefined, reponse: { body?: AwsBody }) => {
      if (!file) return;
      const cle = reponse.body?.key ?? file.s3Multipart?.key;
      if (!cle) return;
      onFichierEnvoye?.({ cle, nom: file.name ?? "fichier", taille: file.size ?? 0, typeMime: file.type ?? "" });
    };
    uppy.on("upload-success", surSucces);
    return () => {
      uppy.off("upload-success", surSucces);
    };
  }, [uppy, onFichierEnvoye]);

  useEffect(() => () => uppy.destroy(), [uppy]);

  return (
    <Dashboard
      uppy={uppy}
      height={hauteur}
      width="100%"
      proudlyDisplayPoweredByUppy={false}
      note={`DWG, DXF, RVT, SKP, 3DM, IFC, GLB, OBJ, PDF, images, cartes (shapefile en .zip), PPTX — 500 Mo max par fichier.`}
    />
  );
}
