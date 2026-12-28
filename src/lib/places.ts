import { z } from "zod";

const MIN_REQUEST_INTERVAL_MS = 1_000;

let lastRequestAt = 0;

export const nominatimPlaceSchema = z.object({
  osm_type: z.string(),
  osm_id: z.number(),
  name: z.string().nullable().optional(),
  display_name: z.string(),
  lat: z.string(),
  lon: z.string(),
});

export const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export type PlaceSearchResult = {
  osmId: string;
  name: string;
  displayName: string;
  latitude: number;
  longitude: number;
};

export function mapNominatimPlace(place: z.infer<typeof nominatimPlaceSchema>): PlaceSearchResult | null {
  const latitude = Number(place.lat);
  const longitude = Number(place.lon);
  if (
    !place.osm_type ||
    !place.display_name ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return {
    osmId: `${place.osm_type}:${place.osm_id}`,
    name: place.name?.trim() || place.display_name.split(",")[0],
    displayName: place.display_name,
    latitude,
    longitude,
  };
}

export function allowOpenStreetMapRequest(now = Date.now()): boolean {
  if (now - lastRequestAt < MIN_REQUEST_INTERVAL_MS) return false;
  lastRequestAt = now;
  return true;
}
