declare module "shpjs" {
  import type { FeatureCollection } from "geojson";
  type Resultat = FeatureCollection & { fileName?: string };
  export default function shp(
    source: ArrayBuffer | string,
  ): Promise<Resultat | Resultat[]>;
}
