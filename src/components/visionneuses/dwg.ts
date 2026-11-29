/**
 * Conversion DWG → DXF dans le navigateur avec LibreDWG (logiciel libre, licence GPL-3.0).
 * Le DXF obtenu est ensuite affiché par la même visionneuse que les DXF.
 * La lecture est très bonne pour les DWG simples, plus approximative pour certains objets
 * récents (blocs dynamiques, contraintes…) : l'aperçu PDF/image reste donc obligatoire.
 */

type ModuleWasm = {
  FS: {
    writeFile: (nom: string, d: Uint8Array) => void;
    readFile: (nom: string) => Uint8Array;
    unlink: (nom: string) => void;
    analyzePath: (nom: string, x: boolean) => { exists: boolean };
  };
  dwg_write_dxf: (entree: string, sortie: string) => number;
};

let chargement: Promise<ModuleWasm> | null = null;

function chargerLibreDwg(): Promise<ModuleWasm> {
  chargement ??= import("@mlightcad/libredwg-web").then(
    async ({ LibreDwg }) => {
      const lib = await LibreDwg.create("/vendor/libredwg");
      return (lib as unknown as { wasmInstance: ModuleWasm }).wasmInstance;
    },
  );
  chargement.catch(() => (chargement = null));
  return chargement;
}

/** Codes d'erreur LibreDWG : à partir de 128, la lecture a échoué ; en dessous, simples avertissements. */
const ERREUR_CRITIQUE = 128;

export async function dwgVersDxf(contenu: ArrayBuffer): Promise<Uint8Array> {
  const wasm = await chargerLibreDwg();
  const entree = `entree-${Date.now()}.dwg`;
  const sortie = `sortie-${Date.now()}.dxf`;
  try {
    wasm.FS.writeFile(entree, new Uint8Array(contenu));
    const code = wasm.dwg_write_dxf(entree, sortie);
    if (code >= ERREUR_CRITIQUE || !wasm.FS.analyzePath(sortie, false).exists)
      throw new Error(
        "ce DWG n'a pas pu être lu (version ou contenu non pris en charge). Ouvre son aperçu",
      );
    return wasm.FS.readFile(sortie);
  } finally {
    for (const f of [entree, sortie])
      if (wasm.FS.analyzePath(f, false).exists) wasm.FS.unlink(f);
  }
}
