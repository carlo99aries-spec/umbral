import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { allowOpenStreetMapRequest, mapNominatimPlace, nominatimPlaceSchema } from "@/lib/places";

const RESULT_LIMIT = 5;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para buscar lugares" }, { status: 401 });
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 3 || query.length > 120) {
    return NextResponse.json({ error: "Escribe entre 3 y 120 caracteres" }, { status: 400 });
  }

  if (!allowOpenStreetMapRequest()) {
    return NextResponse.json(
      { error: "Espera un momento antes de buscar otra ubicación" },
      { status: 429 },
    );
  }
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", String(RESULT_LIMIT));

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
      console.error("OpenStreetMap place search failed", response.status, response.statusText);
      return NextResponse.json({ error: "El buscador de lugares no está disponible" }, { status: 502 });
    }

    const result = z.array(nominatimPlaceSchema).safeParse(await response.json());
    if (!result.success) {
      console.error("OpenStreetMap returned an unexpected place search response", result.error);
      return NextResponse.json({ error: "No se pudieron leer los resultados de lugares" }, { status: 502 });
    }

    const places = result.data.flatMap((place) => {
      const mapped = mapNominatimPlace(place);
      return mapped ? [mapped] : [];
    });

    return NextResponse.json({ places });
  } catch (error) {
    console.error("OpenStreetMap place search request failed", error);
    return NextResponse.json({ error: "No se pudo buscar. Intenta de nuevo más tarde" }, { status: 502 });
  }
}
