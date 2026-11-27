"use client";

import { useEffect, useRef, useState } from "react";
import type OpenSeadragon from "openseadragon";
import {
  BarreOutils,
  BoutonOutil,
  pleinEcran,
  Superposition,
  useLien,
  type Etat,
} from "./commun";

/** Grande image : zoom fluide à la molette, déplacement à la souris (OpenSeadragon). */
export default function VueImage({ id }: { id: string }) {
  const zone = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const vue = useRef<OpenSeadragon.Viewer | null>(null);
  const lien = useLien(id);
  const [etat, setEtat] = useState<Etat>({ etape: "chargement" });

  useEffect(() => {
    if (!lien.url || !zone.current) return;
    let detruit = false;
    let viewer: OpenSeadragon.Viewer | null = null;
    import("openseadragon").then(({ default: OSD }) => {
      if (detruit || !zone.current) return;
      viewer = OSD({
        element: zone.current,
        tileSources: { type: "image", url: lien.url! },
        crossOriginPolicy: "Anonymous",
        showNavigationControl: false,
        showNavigator: true,
        navigatorPosition: "BOTTOM_RIGHT",
        maxZoomPixelRatio: 4,
        visibilityRatio: 0.5,
        gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
      });
      viewer.addHandler("open", () => setEtat({ etape: "pret" }));
      viewer.addHandler("open-failed", () =>
        setEtat({ etape: "erreur", message: "Impossible d'afficher l'image." }),
      );
      vue.current = viewer;
    });
    return () => {
      detruit = true;
      viewer?.destroy();
      vue.current = null;
    };
  }, [lien.url]);

  const etatAffiche: Etat = lien.erreur
    ? { etape: "erreur", message: lien.erreur }
    : etat;
  const zoom = (f: number) => {
    vue.current?.viewport.zoomBy(f);
    vue.current?.viewport.applyConstraints();
  };

  return (
    <div ref={cadre} className="relative h-full w-full bg-neutral-100">
      <div ref={zone} className="absolute inset-0" />
      <BarreOutils>
        <BoutonOutil titre="Zoom avant" onClick={() => zoom(1.5)}>
          +
        </BoutonOutil>
        <BoutonOutil titre="Zoom arrière" onClick={() => zoom(1 / 1.5)}>
          −
        </BoutonOutil>
        <BoutonOutil
          titre="Image entière"
          onClick={() => vue.current?.viewport.goHome()}
        >
          Ajuster
        </BoutonOutil>
        <BoutonOutil
          titre="Plein écran"
          onClick={() => pleinEcran(cadre.current)}
        >
          Plein écran
        </BoutonOutil>
      </BarreOutils>
      <Superposition etat={etatAffiche} />
    </div>
  );
}
