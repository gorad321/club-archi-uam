import "server-only";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { b2, bucketB2 } from "@/lib/b2";
import { SHAPEFILE_OBLIGATOIRES } from "@/lib/fichiers";

/**
 * Lit la liste des fichiers contenus dans un .zip stocké sur Backblaze,
 * SANS télécharger tout le zip : on ne récupère que la fin du fichier,
 * où se trouve le « répertoire central » qui liste les noms.
 */
export async function listerContenuZip(
  cle: string,
  taille: number,
): Promise<string[]> {
  const longueur = Math.min(taille, 1024 * 1024); // dernier Mo
  const debut = taille - longueur;
  const res = await b2().send(
    new GetObjectCommand({
      Bucket: bucketB2(),
      Key: cle,
      Range: `bytes=${debut}-${taille - 1}`,
    }),
  );
  const buf = Buffer.from(await res.Body!.transformToByteArray());
  return lireRepertoireZip(buf, debut);
}

/** Analyse la fin d'un zip. `debut` = position de `buf` dans le fichier complet. */
export function lireRepertoireZip(buf: Buffer, debut: number): string[] {
  // Fin du répertoire central (signature PK\x05\x06), cherchée depuis la fin
  let eocd = -1;
  for (
    let i = buf.length - 22;
    i >= Math.max(0, buf.length - 22 - 65535);
    i--
  ) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error("zip illisible");

  const nbEntrees = buf.readUInt16LE(eocd + 10);
  const tailleRep = buf.readUInt32LE(eocd + 12);
  const offsetRep = buf.readUInt32LE(eocd + 16);
  if (offsetRep === 0xffffffff || tailleRep === 0xffffffff)
    throw new Error("zip64 non pris en charge");

  let pos = offsetRep - debut;
  if (pos < 0 || pos + tailleRep > buf.length)
    throw new Error("répertoire du zip trop grand");

  const noms: string[] = [];
  for (let n = 0; n < nbEntrees; n++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error("zip illisible");
    const lgNom = buf.readUInt16LE(pos + 28);
    const lgExtra = buf.readUInt16LE(pos + 30);
    const lgComm = buf.readUInt16LE(pos + 32);
    noms.push(buf.toString("utf8", pos + 46, pos + 46 + lgNom));
    pos += 46 + lgNom + lgExtra + lgComm;
  }
  return noms;
}

/**
 * Vérifie qu'un .zip de shapefile contient les fichiers obligatoires.
 * Renvoie un message d'erreur en français, ou null si tout va bien.
 */
export async function verifierShapefile(
  cle: string,
  nom: string,
  taille: number,
): Promise<string | null> {
  let noms: string[];
  try {
    noms = await listerContenuZip(cle, taille);
  } catch {
    return `${nom} : zip illisible. Recrée-le avec « Compresser vers → Dossier ZIP » de Windows.`;
  }
  const exts = new Set(
    noms.map((n) =>
      n.lastIndexOf(".") === -1
        ? ""
        : n.slice(n.lastIndexOf(".") + 1).toLowerCase(),
    ),
  );
  const manquants = SHAPEFILE_OBLIGATOIRES.filter((e) => !exts.has(e));
  return manquants.length
    ? `${nom} : le shapefile est incomplet, il manque ${manquants.map((e) => "." + e).join(", ")}.`
    : null;
}
