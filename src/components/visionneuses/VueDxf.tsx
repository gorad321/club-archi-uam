"use client";

import { useEffect, useRef, useState } from "react";
import { Color, Vector3, type BufferGeometry, type Object3D } from "three";
import type { DxfViewer } from "dxf-viewer";
import {
  BarreOutils,
  BoutonOutil,
  chargerContenu,
  pleinEcran,
  Superposition,
  useLien,
  type Etat,
} from "./commun";

type Bornes = { minX: number; maxX: number; minY: number; maxY: number };

/**
 * Cadrage sur la partie principale du dessin. Beaucoup de DWG contiennent, loin du plan,
 * un cartouche, des blocs oubliés ou des points égarés (parfois à des kilomètres) :
 * un cadrage « tout inclure » rend alors le plan minuscule. On repère l'amas de points
 * le plus dense (grille + voisinage), on recommence à l'intérieur tant que ça écarte
 * des éléments isolés, puis on cadre sur cet amas.
 */
function pointsDuDessin(scene: Object3D): [number, number][] {
  const brut: {
    o: Object3D;
    x: (i: number) => number;
    y: (i: number) => number;
    n: number;
  }[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const g = (o as Object3D & { geometry?: BufferGeometry }).geometry;
    if (!g) return;
    const t0 = g.getAttribute("instanceTransform0");
    const t1 = g.getAttribute("instanceTransform1");
    if (t0 && t1) {
      // Blocs répétés (mobilier, portes…) : leur point d'insertion
      brut.push({ o, x: (i) => t0.getZ(i), y: (i) => t1.getZ(i), n: t0.count });
      return;
    }
    const pts = g.getAttribute("instanceTransform");
    if (pts) {
      brut.push({
        o,
        x: (i) => pts.getX(i),
        y: (i) => pts.getY(i),
        n: pts.count,
      });
      return;
    }
    const pos = g.getAttribute("position");
    if (pos)
      brut.push({
        o,
        x: (i) => pos.getX(i),
        y: (i) => pos.getY(i),
        n: pos.count,
      });
  });
  const total = brut.reduce((s, b) => s + b.n, 0);
  const pas = Math.max(1, Math.floor(total / 60000)); // échantillon proportionnel
  const res: [number, number][] = [];
  const v = new Vector3();
  for (const b of brut)
    for (let i = 0; i < b.n; i += pas) {
      v.set(b.x(i), b.y(i), 0).applyMatrix4(b.o.matrixWorld);
      if (Number.isFinite(v.x) && Number.isFinite(v.y)) res.push([v.x, v.y]);
    }
  return res;
}

function amasPrincipal(pts: [number, number][]): [number, number][] {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const N = 24;
  const taille = Math.max(x1 - x0, y1 - y0) / N || 1;
  const cle = (x: number, y: number) =>
    Math.min(N, Math.floor((x - x0) / taille)) * (N + 1) +
    Math.min(N, Math.floor((y - y0) / taille));
  const cases = new Map<number, number>();
  for (const [x, y] of pts) {
    const k = cle(x, y);
    cases.set(k, (cases.get(k) ?? 0) + 1);
  }
  let depart = -1,
    max = 0;
  for (const [k, n] of cases) if (n > max) [depart, max] = [k, n];
  const garde = new Set([depart]);
  const pile = [depart];
  while (pile.length) {
    const k = pile.pop()!;
    const cx = Math.floor(k / (N + 1)),
      cy = k % (N + 1);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const nx = cx + dx,
          ny = cy + dy;
        if (nx < 0 || ny < 0 || nx > N || ny > N) continue;
        const kk = nx * (N + 1) + ny;
        if (!garde.has(kk) && cases.has(kk)) {
          garde.add(kk);
          pile.push(kk);
        }
      }
  }
  return pts.filter(([x, y]) => garde.has(cle(x, y)));
}

function bornesUtiles(scene: Object3D): Bornes | null {
  let pts = pointsDuDessin(scene);
  if (pts.length < 2) return null;
  for (let tour = 0; tour < 5; tour++) {
    const amas = amasPrincipal(pts);
    if (amas.length >= pts.length * 0.98) break; // plus rien d'isolé à écarter
    if (amas.length < pts.length * 0.5) break; // pas d'amas dominant : on garde tout
    pts = amas;
  }
  const xs = pts.map((p) => p[0]).sort((a, b) => a - b);
  const ys = pts.map((p) => p[1]).sort((a, b) => a - b);
  const q = (a: number[], f: number) => a[Math.floor(f * (a.length - 1))];
  const b = {
    minX: q(xs, 0.002),
    maxX: q(xs, 0.998),
    minY: q(ys, 0.002),
    maxY: q(ys, 0.998),
  };
  if (b.maxX - b.minX <= 0 && b.maxY - b.minY <= 0) return null;
  return b;
}

function toutVoir(v: DxfViewer) {
  const b = v.GetBounds();
  const o = v.GetOrigin();
  if (b && o) v.FitView(b.minX - o.x, b.maxX - o.x, b.minY - o.y, b.maxY - o.y);
}

function cadrer(v: DxfViewer) {
  const utiles = bornesUtiles(v.GetScene());
  if (utiles) {
    v.FitView(utiles.minX, utiles.maxX, utiles.minY, utiles.maxY, 0.08);
    return;
  }
  const b = v.GetBounds();
  const o = v.GetOrigin();
  if (b && o) v.FitView(b.minX - o.x, b.maxX - o.x, b.minY - o.y, b.maxY - o.y);
}

type Calque = {
  name: string;
  displayName: string;
  color: number;
  visible: boolean;
};

/**
 * Plans DXF et DWG : zoom à la molette, déplacement à la souris, calques affichables/masquables.
 * Les DWG sont d'abord convertis en DXF dans le navigateur (LibreDWG, voir dwg.ts).
 */
export default function VueDxf({
  id,
  extension,
}: {
  id: string;
  extension: string;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const vue = useRef<DxfViewer | null>(null);
  const lien = useLien(id);
  const [etat, setEtat] = useState<Etat>({ etape: "chargement" });
  const [calques, setCalques] = useState<Calque[]>([]);
  const [panneau, setPanneau] = useState(false);

  useEffect(() => {
    const conteneur = zone.current;
    if (!lien.url || !conteneur) return;
    let detruit = false;
    let viewer: DxfViewer | null = null;
    let urlLocale: string | null = null;
    const arret = new AbortController();

    (async () => {
      try {
        let source = lien.url!;
        if (extension === "dwg") {
          const contenu = await chargerContenu(
            source,
            (p) => setEtat({ etape: "chargement", progression: p }),
            arret.signal,
          );
          if (detruit) return;
          setEtat({
            etape: "chargement",
            message: "Conversion du plan DWG… (quelques secondes)",
          });
          await new Promise((r) => setTimeout(r, 50)); // laisse le message s'afficher
          const { dwgVersDxf } = await import("./dwg");
          const dxf = await dwgVersDxf(contenu);
          if (detruit) return;
          urlLocale = URL.createObjectURL(
            new Blob([dxf as BlobPart], { type: "application/dxf" }),
          );
          source = urlLocale;
        }
        const { DxfViewer } = await import("dxf-viewer");
        if (detruit) return;
        viewer = new DxfViewer(conteneur, {
          clearColor: new Color("#ffffff"),
          autoResize: true,
          colorCorrection: true,
          antialias: true,
        });
        vue.current = viewer;
        await viewer.Load({
          url: source,
          fonts: ["/vendor/polices/DejaVuSans.ttf"],
          progressCbk: (phase, recu, total) =>
            !detruit &&
            setEtat(
              phase === "fetch" && total
                ? { etape: "chargement", progression: recu / total }
                : {
                    etape: "chargement",
                    message:
                      phase === "font"
                        ? "Chargement des polices…"
                        : "Lecture du plan…",
                  },
            ),
        });
        if (detruit) return;
        if (!viewer.GetBounds())
          throw new Error("ce plan ne contient aucun élément affichable");
        cadrer(viewer);
        setCalques(
          (Array.from(viewer.GetLayers(true)) as Calque[]).sort((a, b) =>
            a.displayName.localeCompare(b.displayName, "fr"),
          ),
        );
        setEtat({ etape: "pret" });
      } catch (e) {
        if (detruit) return;
        console.error(e);
        setEtat({
          etape: "erreur",
          message: `Impossible d'afficher ce plan${e instanceof Error && e.message ? ` : ${e.message}` : "."}`,
        });
      }
    })();

    return () => {
      detruit = true;
      arret.abort();
      viewer?.Destroy();
      if (urlLocale) URL.revokeObjectURL(urlLocale);
      vue.current = null;
    };
  }, [lien.url, extension]);

  const ajuster = () => {
    const v = vue.current;
    if (v) cadrer(v);
  };
  const basculer = (nom: string, visible: boolean) => {
    vue.current?.ShowLayer(nom, visible);
    setCalques((cs) => cs.map((c) => (c.name === nom ? { ...c, visible } : c)));
  };
  const tous = (visible: boolean) => {
    for (const c of calques) vue.current?.ShowLayer(c.name, visible);
    setCalques((cs) => cs.map((c) => ({ ...c, visible })));
  };

  const etatAffiche: Etat = lien.erreur
    ? { etape: "erreur", message: lien.erreur }
    : etat;

  return (
    <div ref={cadre} className="relative h-full w-full bg-white">
      <div ref={zone} className="absolute inset-0" />
      {etatAffiche.etape === "pret" && (
        <>
          <BarreOutils>
            <BoutonOutil titre="Cadrer sur le plan" onClick={ajuster}>
              Ajuster
            </BoutonOutil>
            <BoutonOutil
              titre="Afficher tout le fichier, y compris les éléments éloignés"
              onClick={() => vue.current && toutVoir(vue.current)}
            >
              Tout voir
            </BoutonOutil>
            {calques.length > 0 && (
              <BoutonOutil
                titre="Calques"
                actif={panneau}
                onClick={() => setPanneau(!panneau)}
              >
                Calques ({calques.length})
              </BoutonOutil>
            )}
            <BoutonOutil
              titre="Plein écran"
              onClick={() => pleinEcran(cadre.current)}
            >
              Plein écran
            </BoutonOutil>
          </BarreOutils>
          {panneau && (
            <div className="absolute left-3 top-14 z-20 flex max-h-[calc(100%-6rem)] w-64 flex-col bg-white shadow-sm ring-1 ring-neutral-200">
              <div className="flex gap-3 border-b border-neutral-200 px-3 py-2 text-xs">
                <button className="underline" onClick={() => tous(true)}>
                  Tout afficher
                </button>
                <button className="underline" onClick={() => tous(false)}>
                  Tout masquer
                </button>
              </div>
              <ul className="overflow-y-auto py-1 text-sm">
                {calques.map((c) => (
                  <li key={c.name}>
                    <label className="flex cursor-pointer items-center gap-2 px-3 py-1 hover:bg-neutral-50">
                      <input
                        type="checkbox"
                        checked={c.visible}
                        onChange={(e) => basculer(c.name, e.target.checked)}
                      />
                      <span
                        className="h-3 w-3 shrink-0 ring-1 ring-neutral-300"
                        style={{
                          background: `#${c.color.toString(16).padStart(6, "0")}`,
                        }}
                      />
                      <span className="truncate">{c.displayName}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="pointer-events-none absolute bottom-3 left-3 z-20 bg-white/90 px-2 py-1 text-xs text-neutral-600">
            Molette : zoom · Glisser : déplacer
          </p>
        </>
      )}
      <Superposition etat={etatAffiche} />
    </div>
  );
}
