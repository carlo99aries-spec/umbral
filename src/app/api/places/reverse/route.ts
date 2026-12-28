import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  allowOpenStreetMapRequest,
  coordinatesSchema,
  mapNominatimPlace,
  nominatimPlaceSchema,
} from "@/lib/places";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para buscar lugares" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Las coordenadas de ubicación no son válidas" },
      { status: 400 },
    );
  }

  const coordinates = coordinatesSchema.safeParse(body);
  if (!coordinates.success) {
    return NextResponse.json(
      { error: "Las coordenadas de ubicación no son válidas" },
      { status: 400 },
    );
  }

  if (!allowOpenStreetMapRequest()) {
    return NextResponse.json(
      { error: "Espera un momento antes de buscar otra ubicación" },
      { status: 429 },
    );
  }

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(coordinates.data.latitude));
  url.searchParams.set("lon", String(coordinates.data.longitude));
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("zoom", "18");
  url.searchParams.set("addressdetails", "1");

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Umbral/0.1.0 (https://github.com/carlo99aries-spec/umbral)",
        "Accept-Language": "es",
      },
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      console.error("OpenStreetMap reverse lookup failed", response.status, response.statusText);
      return NextResponse.json(
        { error: "El buscador de lugares no está disponible" },
        { status: 502 },
      );
    }

    const result = nominatimPlaceSchema.safeParse(await response.json());
    if (!result.success) {
      console.error("OpenStreetMap returned an unexpected reverse lookup response", result.error);
      return NextResponse.json(
        { error: "No se pudo identificar un lugar cercano" },
        { status: 502 },
      );
    }

    const place = mapNominatimPlace(result.data);
    if (!place) {
      return NextResponse.json(
        { error: "No encontramos un lugar en esa ubicación" },
        { status: 404 },
      );
    }

    return NextResponse.json({ place });
  } catch (error) {
    console.error("OpenStreetMap reverse lookup request failed", error);
    return NextResponse.json(
      { error: "No se pudo buscar. Intenta de nuevo más tarde" },
      { status: 502 },
    );
  }
}
