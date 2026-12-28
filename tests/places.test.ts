import { describe, expect, it } from "vitest";
import {
  allowOpenStreetMapRequest,
  coordinatesSchema,
  mapNominatimPlace,
} from "../src/lib/places";

describe("mapNominatimPlace", () => {
  it("normalizes OSM coordinates and uses the address when a name is missing", () => {
    expect(
      mapNominatimPlace({
        osm_type: "way",
        osm_id: 42,
        name: null,
        display_name: "Plaza, Tijuana, México",
        lat: "32.5",
        lon: "-116.9",
      }),
    ).toEqual({
      osmId: "way:42",
      name: "Plaza",
      displayName: "Plaza, Tijuana, México",
      latitude: 32.5,
      longitude: -116.9,
    });
  });

  it("rejects coordinates outside valid geographic bounds", () => {
    expect(
      mapNominatimPlace({
        osm_type: "node",
        osm_id: 1,
        display_name: "Lugar",
        lat: "91",
        lon: "0",
      }),
    ).toBeNull();
  });
});

describe("allowOpenStreetMapRequest", () => {
  it("enforces a shared one-second interval between place lookups", () => {
    const start = Date.now() + 10_000;
    expect(allowOpenStreetMapRequest(start)).toBe(true);
    expect(allowOpenStreetMapRequest(start + 999)).toBe(false);
    expect(allowOpenStreetMapRequest(start + 1_000)).toBe(true);
  });
});

describe("coordinatesSchema", () => {
  it("accepts valid coordinates and rejects values outside the globe", () => {
    expect(coordinatesSchema.safeParse({ latitude: 32.5, longitude: -116.9 }).success).toBe(true);
    expect(coordinatesSchema.safeParse({ latitude: 91, longitude: 0 }).success).toBe(false);
    expect(coordinatesSchema.safeParse({ latitude: 0, longitude: Number.NaN }).success).toBe(false);
  });
});
