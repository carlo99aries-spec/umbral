"use client";

import { useEffect, useState } from "react";

export interface SelectedPlace {
  osmId: string;
  name: string;
  displayName: string;
  latitude: number;
  longitude: number;
}

interface PlacePickerProps {
  selected: SelectedPlace | null;
  onChange: (place: SelectedPlace | null) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlace(value: unknown): value is SelectedPlace {
  if (!isRecord(value)) return false;
  return (
    typeof value.osmId === "string" &&
    typeof value.name === "string" &&
    typeof value.displayName === "string" &&
    typeof value.latitude === "number" &&
    typeof value.longitude === "number"
  );
}

export function PlacePicker({ selected, onChange }: PlacePickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SelectedPlace[]>([]);
  const [locationCandidate, setLocationCandidate] = useState<SelectedPlace | null>(null);
  const [loading, setLoading] = useState(false);
  const [findingLocation, setFindingLocation] = useState(false);
  const [error, setError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locationMessage, setLocationMessage] = useState("");

  useEffect(() => {
    const term = query.trim();
    if (selected || term.length < 3) {
      setResults([]);
      setLoading(false);
      setError("");
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/places/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        const payload: unknown = await response.json();

        if (!response.ok) {
          const message =
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "No se pudieron buscar lugares";
          setError(message);
          setResults([]);
          return;
        }

        const places =
          isRecord(payload) && Array.isArray(payload.places)
            ? payload.places.filter(isPlace)
            : [];
        setResults(places);
        if (places.length === 0) {
          setError("No encontramos el lugar. Prueba agregar ciudad y estado, por ejemplo “Galerías Tijuana México”.");
        }
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError("No se pudo buscar. Revisa tu conexión e intenta de nuevo");
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 1_100);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, selected]);

  function updateQuery(value: string) {
    setQuery(value);
    setError("");
    setLocationError("");
    setLocationMessage("");
    setLocationCandidate(null);
    if (selected) onChange(null);
  }

  function choosePlace(place: SelectedPlace) {
    onChange(place);
    setQuery(place.name);
    setResults([]);
    setLocationCandidate(null);
    setLocationError("");
    setLocationMessage("");
  }

  function getLocationError(reason: GeolocationPositionError): string {
    switch (reason.code) {
      case reason.PERMISSION_DENIED:
        return "No se concedió permiso para acceder a tu ubicación.";
      case reason.POSITION_UNAVAILABLE:
        return "No pudimos determinar tu ubicación. Intenta de nuevo o busca el lugar manualmente.";
      case reason.TIMEOUT:
        return "La ubicación tardó demasiado. Intenta de nuevo o busca el lugar manualmente.";
      default:
        return "No se pudo obtener tu ubicación. Intenta de nuevo.";
    }
  }

  async function findNearbyPlace() {
    setLocationError("");
    setLocationMessage("");
    setError("");
    setLocationCandidate(null);
    setResults([]);
    setQuery("");

    if (!navigator.geolocation) {
      setLocationError("Este navegador no permite obtener la ubicación. Puedes buscar el lugar manualmente.");
      return;
    }
    if (!window.isSecureContext) {
      setLocationError("La ubicación requiere una conexión segura (HTTPS). Puedes buscar el lugar manualmente.");
      return;
    }

    setFindingLocation(true);
    setLocationMessage("Solicitando ubicación…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await fetch("/api/places/reverse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude: coords.latitude,
              longitude: coords.longitude,
            }),
          });
          const payload: unknown = await response.json();

          if (!response.ok) {
            const message =
              isRecord(payload) && typeof payload.error === "string"
                ? payload.error
                : "No se pudo buscar un lugar cercano";
            setLocationError(message);
            setLocationMessage("");
            return;
          }
          const place = isRecord(payload) && isPlace(payload.place) ? payload.place : null;
          if (!place) {
            setLocationError("El servidor devolvió una ubicación inválida. Busca el lugar manualmente.");
            setLocationMessage("");
            return;
          }

          setLocationCandidate(place);
          setLocationMessage("Encontramos un lugar cercano. Confirma que sea el correcto antes de agregarlo.");
        } catch {
          setLocationError("No se pudo buscar el lugar cercano. Revisa tu conexión e intenta de nuevo.");
          setLocationMessage("");
        } finally {
          setFindingLocation(false);
        }
      },
      (reason) => {
        setFindingLocation(false);
        setLocationMessage("");
        setLocationError(getLocationError(reason));
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 },
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={findNearbyPlace}
        disabled={findingLocation || loading}
        className="btn-ghost w-full px-3 py-2.5 text-sm disabled:opacity-50"
      >
        {findingLocation ? "Buscando ubicación…" : "Usar mi ubicación actual"}
      </button>
      {locationMessage && (
        <p role="status" className="text-xs text-[#35566d]">
          {locationMessage}
        </p>
      )}
      {locationError && (
        <p role="alert" className="text-xs text-[#8a4552]">
          {locationError}
        </p>
      )}
      <label className="block">
        <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#a49db8]">
          Agregar ubicación
        </span>
        <input
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder="Busca un lugar, por ejemplo Plaza Galerías Tijuana"
          className="field text-sm"
          autoComplete="off"
        />
      </label>

      {loading && <p className="text-xs text-[#6b6480]">Buscando lugares…</p>}
      {error && <p className="text-xs text-[#6b6480]">{error}</p>}

      {locationCandidate && (
        <div className="rounded-2xl border border-white/60 bg-white/55 p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#35566d]">
            Lugar cercano detectado
          </p>
          <p className="mt-1 text-sm font-extrabold text-[#06263a]">{locationCandidate.name}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#35566d]">
            {locationCandidate.displayName}
          </p>
          <button
            type="button"
            onClick={() => choosePlace(locationCandidate)}
            className="btn-primary mt-3 px-4 py-2 text-xs"
          >
            Seleccionar este lugar
          </button>
        </div>
      )}

      {results.length > 0 && (
        <ul className="overflow-hidden rounded-2xl border border-[#f0ecf4] bg-white">
          {results.map((place) => (
            <li key={place.osmId} className="border-b border-[#f3eef6] last:border-0">
              <button
                type="button"
                onClick={() => choosePlace(place)}
                className="w-full px-3 py-2.5 text-left hover:bg-[#faf7fb]"
              >
                <span className="block text-sm font-bold text-[#3b3550]">{place.name}</span>
                <span className="mt-0.5 block text-xs text-[#6b6480]">{place.displayName}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="flex items-start justify-between gap-3 rounded-2xl bg-[#d6e8f7] p-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-[#2f5c80]">{selected.name}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#456d8c]">{selected.displayName}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setQuery("");
            }}
            className="shrink-0 rounded-full px-2 py-1 text-xs font-bold text-[#456d8c]"
          >
            Quitar
          </button>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-[#a49db8]">
        La búsqueda y las coordenadas al usar tu ubicación se envían a OpenStreetMap para encontrar
        el lugar. Solo se comparte el lugar que selecciones; no hay seguimiento continuo.{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          © colaboradores de OpenStreetMap
        </a>
        .
      </p>
    </div>
  );
}
