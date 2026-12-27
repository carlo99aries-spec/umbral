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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    if (selected) onChange(null);
  }

  function choosePlace(place: SelectedPlace) {
    onChange(place);
    setQuery(place.name);
    setResults([]);
  }

  return (
    <div className="space-y-2">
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
        La búsqueda se envía a OpenStreetMap.{" "}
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
