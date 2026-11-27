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

export type FichierEnvoye = {
  cle: string;
  nom: string;
  taille: number;
  typeMime: string;
};

type Props = {
  /** Appelé pour chaque fichier arrivé sur Backblaze. */
  onFichierEnvoye?: (f: FichierEnvoye) => void;
  hauteur?: number;
  /** Envoi dès qu'un fichier est ajouté, puis retrait de la liste d'Uppy une fois arrivé. */
  automatique?: boolean;
  /** Identifiant unique si plusieurs zones d'envoi coexistent (sert aussi à la reprise). */
  id?: string;
  /** Restreint les formats acceptés (ex. [".dwg"] pour remplacer un DWG). */
  typesAcceptes?: string[];
  maxFichiers?: number;
  note?: string;
};

/** Supprime de Backblaze un fichier envoyé mais pas encore rattaché à un travail. */
export async function supprimerEnvoi(cle: string) {
  const { url } = await signerRequete({ method: "DELETE", key: cle });
  await fetch(url, { method: "DELETE" });
}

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

function creerUppy(
  automatique: boolean,
  id: string,
  typesAcceptes: string[],
  maxFichiers: number | undefined,
) {
  return (
    new Uppy<Meta, AwsBody>({
      id,
      locale: French,
      autoProceed: automatique,
      restrictions: {
        maxFileSize: TAILLE_MAX_OCTETS,
        allowedFileTypes: typesAcceptes,
        maxNumberOfFiles: maxFichiers,
      },
    })
      .use(AwsS3, {
        // Petits fichiers : un seul envoi. Gros fichiers : morceaux de 10 Mo,
        // renvoyés automatiquement si la connexion coupe.
        shouldUseMultipart: (file) => (file.size ?? 0) > SEUIL_MULTIPART_OCTETS,
        getChunkSize: () => TAILLE_MORCEAU_OCTETS,
        limit: 3,
        allowedMetaFields: false,
        // Le serveur choisit le dossier final ; on lui transmet juste le nom d'origine
        generateObjectKey: (file) => file.name ?? "fichier",
        signRequest: signerRequete,
      })
      // Garde l'état de l'envoi si l'onglet se ferme ; il suffit de rouvrir la page.
      .use(GoldenRetriever, { expires: 24 * 60 * 60 * 1000 })
  );
}

export function EnvoiFichiers({
  onFichierEnvoye,
  hauteur = 380,
  automatique = false,
  id = "envoi-club-archi",
  typesAcceptes = EXTENSIONS_ACCEPTEES,
  maxFichiers,
  note,
}: Props) {
  const [uppy] = useState(() =>
    creerUppy(automatique, id, typesAcceptes, maxFichiers),
  );

  useEffect(() => {
    const surSucces = (
      file: UppyFile<Meta, AwsBody> | undefined,
      reponse: { body?: AwsBody },
    ) => {
      if (!file) return;
      const cle = reponse.body?.key ?? file.s3Multipart?.key;
      if (!cle) return;
      onFichierEnvoye?.({
        cle,
        nom: file.name ?? "fichier",
        taille: file.size ?? 0,
        typeMime: file.type ?? "",
      });
      if (automatique) setTimeout(() => uppy.removeFile(file.id), 1200);
    };
    uppy.on("upload-success", surSucces);
    return () => {
      uppy.off("upload-success", surSucces);
    };
  }, [uppy, onFichierEnvoye, automatique]);

  // Pas de uppy.destroy() au démontage : en développement, React monte/démonte
  // les composants deux fois (StrictMode) et l'instance détruite ne s'affichait plus.

  return (
    <Dashboard
      uppy={uppy}
      height={hauteur}
      width="100%"
      proudlyDisplayPoweredByUppy={false}
      note={
        note ??
        "DWG, DXF, RVT, SKP, 3DM, IFC, GLB, OBJ, PDF, images, cartes (shapefile en .zip), PPTX — 500 Mo max par fichier."
      }
    />
  );
}
