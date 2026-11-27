"use client";

import { useEffect, useRef, useState } from "react";
import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import type { Map as CarteMapLibre } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  BarreOutils,
  BoutonOutil,
  chargerContenu,
  pleinEcran,
  Superposition,
  useLien,
  type Etat,
} from "./commun";

/**
 * Cartes SIG : shapefile (.zip), GeoJSON, KML — affichées sur un fond OpenStreetMap
 * ou satellite. Clic sur un élément : ses attributs.
 */

type Couche = { nom: string; donnees: FeatureCollection; couleur: string };
const COULEURS = [
  "#c2410c",
  "#1d4ed8",
  "#15803d",
  "#7e22ce",
  "#b91c1c",
  "#0f766e",
];

async function lireCouches(
  extension: string,
  contenu: ArrayBuffer,
): Promise<{ nom: string; donnees: FeatureCollection }[]> {
  if (extension === "zip") {
    const { default: shp } = await import("shpjs");
    const r = await shp(contenu);
    return (Array.isArray(r) ? r : [r]).map((c, i) => ({
      nom: c.fileName?.split("/").pop() ?? `Couche ${i + 1}`,
      donnees: c,
    }));
  }
  const texte = new TextDecoder().decode(contenu);
  if (extension === "kml") {
    const { kml } = await import("@tmcw/togeojson");
    const doc = new DOMParser().parseFromString(texte, "text/xml");
    return [{ nom: "KML", donnees: kml(doc) as FeatureCollection }];
  }
  const json = JSON.parse(texte) as FeatureCollection | Feature;
  return [
    {
      nom: "GeoJSON",
      donnees:
        json.type === "FeatureCollection"
          ? json
          : { type: "FeatureCollection", features: [json as Feature] },
    },
  ];
}

function etendue(couches: Couche[]): [number, number, number, number] | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const visiter = (
    c: Position | Position[] | Position[][] | Position[][][],
  ) => {
    if (typeof c[0] === "number") {
      const [x, y] = c as Position;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    } else for (const s of c as Position[]) visiter(s);
  };
  const geom = (g: Geometry | null) => {
    if (!g) return;
    if (g.type === "GeometryCollection") g.geometries.forEach(geom);
    else visiter(g.coordinates);
  };
  for (const c of couches) for (const f of c.donnees.features) geom(f.geometry);
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
}

const echapper = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const FONDS = {
  plan: {
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    attribution: "© contributeurs OpenStreetMap",
    maxzoom: 19,
  },
  satellite: {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    ],
    attribution: "Imagerie © Esri",
    maxzoom: 19,
  },
} as const;
type Fond = keyof typeof FONDS;

export default function VueCarte({
  id,
  extension,
}: {
  id: string;
  extension: string;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const carte = useRef<CarteMapLibre | null>(null);
  const bornes = useRef<[number, number, number, number] | null>(null);
  const lien = useLien(id);
  const [etat, setEtat] = useState<Etat>({ etape: "chargement" });
  const [couches, setCouches] = useState<(Couche & { visible: boolean })[]>([]);
  const [fond, setFond] = useState<Fond>("plan");

  useEffect(() => {
    const conteneur = zone.current;
    if (!lien.url || !conteneur) return;
    const arret = new AbortController();
    let detruit = false;
    let map: CarteMapLibre | null = null;

    (async () => {
      try {
        const contenu = await chargerContenu(
          lien.url!,
          (p) => setEtat({ etape: "chargement", progression: p }),
          arret.signal,
        );
        if (detruit) return;
        setEtat({ etape: "chargement", message: "Lecture de la carte…" });
        const lues = (
          await lireCouches(extension, contenu).catch((e) => {
            console.error(e);
            throw new Error(
              "le fichier est endommagé ou n'est pas une carte valide (vérifie qu'il s'ouvre dans QGIS)",
            );
          })
        ).filter((c) => c.donnees.features.length > 0);
        if (!lues.length) throw new Error("aucun élément géographique trouvé");
        const avecCouleur: Couche[] = lues.map((c, i) => ({
          ...c,
          couleur: COULEURS[i % COULEURS.length],
        }));
        const b = etendue(avecCouleur);
        if (!b) throw new Error("aucune coordonnée trouvée");
        if (b[0] < -180 || b[2] > 180 || b[1] < -90 || b[3] > 90)
          throw new Error(
            "les coordonnées ne sont pas en longitude/latitude. Pour un shapefile, ajoute le fichier .prj (projection) dans le .zip",
          );
        bornes.current = b;

        const maplibregl = await import("maplibre-gl");
        if (detruit) return;
        // Le « worker » de MapLibre est servi tel quel depuis public/ (le bundler ne le copie pas)
        maplibregl.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");
        const m = new maplibregl.Map({
          container: conteneur,
          style: {
            version: 8,
            sources: Object.fromEntries(
              (Object.keys(FONDS) as Fond[]).map((f) => [
                `fond-${f}`,
                {
                  type: "raster" as const,
                  tileSize: 256,
                  tiles: [...FONDS[f].tiles],
                  attribution: FONDS[f].attribution,
                  maxzoom: FONDS[f].maxzoom,
                },
              ]),
            ),
            layers: (Object.keys(FONDS) as Fond[]).map((f) => ({
              id: `fond-${f}`,
              type: "raster" as const,
              source: `fond-${f}`,
              layout: { visibility: f === "plan" ? "visible" : "none" },
            })),
          },
          bounds: [b[0], b[1], b[2], b[3]],
          fitBoundsOptions: { padding: 40, maxZoom: 18 },
          attributionControl: { compact: true },
        });
        map = m;
        m.addControl(new maplibregl.NavigationControl(), "top-right");
        m.addControl(
          new maplibregl.ScaleControl({ unit: "metric" }),
          "bottom-right",
        );
        carte.current = m;

        m.on("load", () => {
          const idsCliquables: string[] = [];
          avecCouleur.forEach((c, i) => {
            const src = `couche-${i}`;
            m.addSource(src, { type: "geojson", data: c.donnees });
            const geo = (types: string[]) =>
              ["in", ["geometry-type"], ["literal", types]] as never;
            m.addLayer({
              id: `${src}-surface`,
              type: "fill",
              source: src,
              filter: geo(["Polygon", "MultiPolygon"]),
              paint: { "fill-color": c.couleur, "fill-opacity": 0.25 },
            });
            m.addLayer({
              id: `${src}-ligne`,
              type: "line",
              source: src,
              filter: geo([
                "Polygon",
                "MultiPolygon",
                "LineString",
                "MultiLineString",
              ]),
              paint: { "line-color": c.couleur, "line-width": 1.6 },
            });
            m.addLayer({
              id: `${src}-point`,
              type: "circle",
              source: src,
              filter: geo(["Point", "MultiPoint"]),
              paint: {
                "circle-color": c.couleur,
                "circle-radius": 5,
                "circle-stroke-color": "#fff",
                "circle-stroke-width": 1.5,
              },
            });
            idsCliquables.push(
              `${src}-surface`,
              `${src}-ligne`,
              `${src}-point`,
            );
          });

          m.on("click", (e) => {
            const f = m.queryRenderedFeatures(e.point, {
              layers: idsCliquables,
            })[0];
            if (!f) return;
            const props = Object.entries(f.properties ?? {});
            new maplibregl.Popup({ maxWidth: "320px" })
              .setLngLat(e.lngLat)
              .setHTML(
                props.length
                  ? `<table class="text-xs">${props
                      .map(
                        ([k, v]) =>
                          `<tr><th class="pr-3 text-left font-medium text-neutral-500 align-top">${echapper(k)}</th><td>${echapper(String(v ?? ""))}</td></tr>`,
                      )
                      .join("")}</table>`
                  : '<p class="text-xs text-neutral-500">Aucun attribut</p>',
              )
              .addTo(m);
          });
          for (const l of idsCliquables) {
            m.on("mouseenter", l, () => {
              m.getCanvas().style.cursor = "pointer";
            });
            m.on("mouseleave", l, () => {
              m.getCanvas().style.cursor = "";
            });
          }
          setCouches(avecCouleur.map((c) => ({ ...c, visible: true })));
          setEtat({ etape: "pret" });
        });
      } catch (e) {
        if (detruit) return;
        console.error(e);
        setEtat({
          etape: "erreur",
          message: `Impossible d'afficher cette carte${e instanceof Error && e.message ? ` : ${e.message}` : "."}`,
        });
      }
    })();

    return () => {
      detruit = true;
      arret.abort();
      map?.remove();
      carte.current = null;
    };
  }, [lien.url, extension]);

  const changerFond = (f: Fond) => {
    const map = carte.current;
    if (!map) return;
    for (const x of Object.keys(FONDS))
      map.setLayoutProperty(
        `fond-${x}`,
        "visibility",
        x === f ? "visible" : "none",
      );
    setFond(f);
  };
  const basculer = (i: number, visible: boolean) => {
    const map = carte.current;
    if (!map) return;
    for (const s of ["surface", "ligne", "point"])
      map.setLayoutProperty(
        `couche-${i}-${s}`,
        "visibility",
        visible ? "visible" : "none",
      );
    setCouches((cs) => cs.map((c, j) => (j === i ? { ...c, visible } : c)));
  };
  const ajuster = () => {
    const b = bornes.current;
    if (b) carte.current?.fitBounds(b, { padding: 40, maxZoom: 18 });
  };

  const etatAffiche: Etat = lien.erreur
    ? { etape: "erreur", message: lien.erreur }
    : etat;

  return (
    <div ref={cadre} className="relative h-full w-full bg-neutral-100">
      <div ref={zone} className="h-full w-full" />
      {etatAffiche.etape === "pret" && (
        <>
          <BarreOutils>
            <BoutonOutil
              titre="Fond plan"
              actif={fond === "plan"}
              onClick={() => changerFond("plan")}
            >
              Plan
            </BoutonOutil>
            <BoutonOutil
              titre="Fond satellite"
              actif={fond === "satellite"}
              onClick={() => changerFond("satellite")}
            >
              Satellite
            </BoutonOutil>
            <BoutonOutil titre="Recentrer sur les données" onClick={ajuster}>
              Ajuster
            </BoutonOutil>
            <BoutonOutil
              titre="Plein écran"
              onClick={() => pleinEcran(cadre.current)}
            >
              Plein écran
            </BoutonOutil>
          </BarreOutils>
          <div className="absolute bottom-8 left-3 z-20 max-w-64 bg-white/95 px-3 py-2 text-xs shadow-sm ring-1 ring-neutral-200">
            {couches.map((c, i) => (
              <label
                key={i}
                className="flex cursor-pointer items-center gap-2 py-0.5"
              >
                <input
                  type="checkbox"
                  checked={c.visible}
                  onChange={(e) => basculer(i, e.target.checked)}
                />
                <span
                  className="h-3 w-3 shrink-0"
                  style={{ background: c.couleur }}
                />
                <span className="truncate">
                  {c.nom} · {c.donnees.features.length.toLocaleString("fr-FR")}
                </span>
              </label>
            ))}
            <p className="mt-1 text-neutral-500">
              Clique sur un élément pour voir ses attributs.
            </p>
          </div>
        </>
      )}
      <Superposition etat={etatAffiche} />
    </div>
  );
}
