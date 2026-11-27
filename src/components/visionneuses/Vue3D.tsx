"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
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
 * Maquettes 3D (GLB, OBJ, Rhino 3DM, IFC) avec three.js.
 * Clic gauche : tourner · clic droit : déplacer · molette : zoom.
 */

type Progression = (p: number, message?: string) => void;

async function chargerModele(
  extension: string,
  contenu: ArrayBuffer,
  progression: Progression,
): Promise<THREE.Object3D> {
  switch (extension) {
    case "glb": {
      const { GLTFLoader } =
        await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { DRACOLoader } =
        await import("three/examples/jsm/loaders/DRACOLoader.js");
      const { MeshoptDecoder } =
        await import("three/examples/jsm/libs/meshopt_decoder.module.js");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(new DRACOLoader().setDecoderPath("/vendor/draco/"));
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(contenu, "");
      return gltf.scene;
    }
    case "obj": {
      const { OBJLoader } =
        await import("three/examples/jsm/loaders/OBJLoader.js");
      return new OBJLoader().parse(new TextDecoder().decode(contenu));
    }
    case "3dm": {
      const { Rhino3dmLoader } =
        await import("three/examples/jsm/loaders/3DMLoader.js");
      const loader = new Rhino3dmLoader();
      loader.setLibraryPath("/vendor/rhino3dm/");
      const objet = await new Promise<THREE.Object3D>((ok, ko) =>
        loader.parse(contenu, ok, ko),
      );
      loader.dispose();
      objet.rotation.x = -Math.PI / 2; // Rhino est « Z en haut »
      return objet;
    }
    case "ifc":
      return chargerIfc(contenu, progression);
  }
  throw new Error("Format 3D non pris en charge.");
}

async function chargerIfc(
  contenu: ArrayBuffer,
  progression: Progression,
): Promise<THREE.Object3D> {
  const WebIFC = await import("web-ifc");
  const api = new WebIFC.IfcAPI();
  api.SetWasmPath("/vendor/web-ifc/", true);
  await api.Init();
  const modele = api.OpenModel(new Uint8Array(contenu), {
    COORDINATE_TO_ORIGIN: true,
  });
  const groupe = new THREE.Group();
  const materiaux = new Map<string, THREE.Material>();
  const materiau = (c: { x: number; y: number; z: number; w: number }) => {
    const cle = `${c.x},${c.y},${c.z},${c.w}`;
    let m = materiaux.get(cle);
    if (!m) {
      m = new THREE.MeshLambertMaterial({
        color: new THREE.Color(c.x, c.y, c.z),
        opacity: c.w,
        transparent: c.w < 1,
        depthWrite: c.w >= 1,
        side: THREE.DoubleSide,
      });
      materiaux.set(cle, m);
    }
    return m;
  };

  api.StreamAllMeshes(modele, (mesh, index, total) => {
    if (index % 50 === 0)
      progression(index / Math.max(total, 1), "Construction de la maquette…");
    const placees = mesh.geometries;
    for (let i = 0; i < placees.size(); i++) {
      const pg = placees.get(i);
      if (pg.geomType !== undefined && pg.geomType !== 0) continue;
      const geo = api.GetGeometry(modele, pg.geometryExpressID);
      const sommets = api.GetVertexArray(
        geo.GetVertexData(),
        geo.GetVertexDataSize(),
      );
      const indices = api.GetIndexArray(
        geo.GetIndexData(),
        geo.GetIndexDataSize(),
      );
      // Sommets entrelacés : x, y, z, nx, ny, nz
      const n = sommets.length / 6;
      const positions = new Float32Array(n * 3);
      const normales = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) {
        positions[j * 3] = sommets[j * 6];
        positions[j * 3 + 1] = sommets[j * 6 + 1];
        positions[j * 3 + 2] = sommets[j * 6 + 2];
        normales[j * 3] = sommets[j * 6 + 3];
        normales[j * 3 + 1] = sommets[j * 6 + 4];
        normales[j * 3 + 2] = sommets[j * 6 + 5];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(normales, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
      const objet = new THREE.Mesh(g, materiau(pg.color));
      objet.matrix.fromArray(pg.flatTransformation);
      objet.matrixAutoUpdate = false;
      groupe.add(objet);
      (geo as unknown as { delete?: () => void }).delete?.();
    }
  });
  api.CloseModel(modele);
  return groupe;
}

const VUES = {
  "3d": new THREE.Vector3(1, 0.8, 1),
  dessus: new THREE.Vector3(0, 1, 0.0001),
  face: new THREE.Vector3(0, 0, 1),
  cote: new THREE.Vector3(1, 0, 0),
} as const;
type Vue = keyof typeof VUES;

export default function Vue3D({
  id,
  extension,
}: {
  id: string;
  extension: string;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const outils = useRef<{
    cadrer: (vue: Vue) => void;
    filDeFer: (actif: boolean) => void;
  } | null>(null);
  const lien = useLien(id);
  const [etat, setEtat] = useState<Etat>({ etape: "chargement" });
  const [vue, setVue] = useState<Vue>("3d");
  const [fil, setFil] = useState(false);
  const [infos, setInfos] = useState<string | null>(null);

  useEffect(() => {
    const conteneur = zone.current;
    if (!lien.url || !conteneur) return;
    const arret = new AbortController();
    let detruit = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(conteneur.clientWidth, conteneur.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    conteneur.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f5f5f4");
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 2.2));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.6);
    soleil.position.set(1, 2, 1.5);
    scene.add(soleil);

    const camera = new THREE.PerspectiveCamera(
      45,
      conteneur.clientWidth / conteneur.clientHeight,
      0.01,
      1e7,
    );
    camera.position.set(10, 8, 10);
    const controles = new OrbitControls(camera, renderer.domElement);
    controles.enableDamping = true;
    controles.screenSpacePanning = true;

    let modele: THREE.Object3D | null = null;
    const boite = new THREE.Box3();

    const cadrer = (v: Vue) => {
      if (boite.isEmpty()) return;
      const centre = boite.getCenter(new THREE.Vector3());
      const rayon = boite.getSize(new THREE.Vector3()).length() / 2 || 1;
      const distance = rayon / Math.sin((camera.fov * Math.PI) / 360);
      camera.position.copy(centre).add(
        VUES[v]
          .clone()
          .normalize()
          .multiplyScalar(distance * 1.05),
      );
      camera.near = distance / 1000;
      camera.far = distance * 100;
      camera.updateProjectionMatrix();
      controles.target.copy(centre);
      controles.update();
    };
    const filDeFer = (actif: boolean) => {
      modele?.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        for (const x of Array.isArray(m) ? m : [m])
          (x as THREE.MeshStandardMaterial).wireframe = actif;
      });
    };
    outils.current = { cadrer, filDeFer };

    let animation = 0;
    const boucle = () => {
      animation = requestAnimationFrame(boucle);
      controles.update();
      renderer.render(scene, camera);
    };
    boucle();

    const redimension = new ResizeObserver(() => {
      const l = conteneur.clientWidth;
      const h = conteneur.clientHeight;
      if (!l || !h) return;
      renderer.setSize(l, h);
      camera.aspect = l / h;
      camera.updateProjectionMatrix();
    });
    redimension.observe(conteneur);

    (async () => {
      try {
        const contenu = await chargerContenu(
          lien.url!,
          (p) => setEtat({ etape: "chargement", progression: p }),
          arret.signal,
        );
        if (detruit) return;
        setEtat({ etape: "chargement", message: "Lecture de la maquette…" });
        const objet = await chargerModele(extension, contenu, (p, message) =>
          setEtat({ etape: "chargement", progression: p, message }),
        );
        if (detruit) return;
        objet.updateMatrixWorld(true);
        boite.setFromObject(objet);
        if (boite.isEmpty())
          throw new Error(
            "Ce fichier ne contient aucune géométrie affichable.",
          );
        modele = objet;
        scene.add(objet);
        let nb = 0;
        objet.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) nb++;
        });
        const taille = boite.getSize(new THREE.Vector3());
        setInfos(
          `${nb.toLocaleString("fr-FR")} objet${nb > 1 ? "s" : ""} · ${[
            taille.x,
            taille.z,
            taille.y,
          ]
            .map((v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 1 }))
            .join(" × ")}`,
        );
        cadrer("3d");
        setEtat({ etape: "pret" });
      } catch (e) {
        if (detruit) return;
        console.error(e);
        setEtat({
          etape: "erreur",
          message:
            e instanceof Error && e.message
              ? `Impossible d'afficher cette maquette : ${e.message}`
              : "Impossible d'afficher cette maquette.",
        });
      }
    })();

    return () => {
      detruit = true;
      arret.abort();
      cancelAnimationFrame(animation);
      redimension.disconnect();
      controles.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (m) for (const x of Array.isArray(m) ? m : [m]) x.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      outils.current = null;
    };
  }, [lien.url, extension]);

  const etatAffiche: Etat = lien.erreur
    ? { etape: "erreur", message: lien.erreur }
    : etat;

  return (
    <div ref={cadre} className="relative h-full w-full bg-neutral-100">
      <div ref={zone} className="absolute inset-0" />
      {etatAffiche.etape === "pret" && (
        <>
          <BarreOutils>
            {(
              [
                ["3d", "3D"],
                ["dessus", "Dessus"],
                ["face", "Face"],
                ["cote", "Côté"],
              ] as const
            ).map(([v, libelle]) => (
              <BoutonOutil
                key={v}
                titre={`Vue ${libelle}`}
                actif={vue === v}
                onClick={() => {
                  setVue(v);
                  outils.current?.cadrer(v);
                }}
              >
                {libelle}
              </BoutonOutil>
            ))}
            <BoutonOutil
              titre="Fil de fer"
              actif={fil}
              onClick={() => {
                outils.current?.filDeFer(!fil);
                setFil(!fil);
              }}
            >
              Fil de fer
            </BoutonOutil>
            <BoutonOutil
              titre="Plein écran"
              onClick={() => pleinEcran(cadre.current)}
            >
              Plein écran
            </BoutonOutil>
          </BarreOutils>
          <p className="pointer-events-none absolute bottom-3 left-3 z-20 bg-white/90 px-2 py-1 text-xs text-neutral-600">
            Clic gauche : tourner · Clic droit : déplacer · Molette : zoom
            {infos && ` · ${infos}`}
          </p>
        </>
      )}
      <Superposition etat={etatAffiche} />
    </div>
  );
}
