import type { SubcuencaFeature } from "./types";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

export async function findSubcuencaAt(
  collection: FeatureCollection<Polygon | MultiPolygon, SubcuencaFeature["properties"]>,
  lng: number,
  lat: number,
) {
  const turf = await import("@turf/turf");
  const here = turf.point([lng, lat]);
  for (const feature of collection.features) {
    if (feature.geometry.type !== "Polygon" && feature.geometry.type !== "MultiPolygon") continue;
    if (turf.booleanPointInPolygon(here, feature)) return feature;
  }
  return null;
}
