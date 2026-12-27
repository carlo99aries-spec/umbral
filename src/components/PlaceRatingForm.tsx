"use client";

import { useActionState, useState } from "react";
import { ratePlaceAction, type ActionState } from "@/lib/actions";

const initialState: ActionState = {};

export function PlaceRatingForm({
  placeId,
  initialStars,
  avgStars,
  ratingCount,
}: {
  placeId: string;
  initialStars: number;
  avgStars: number | null;
  ratingCount: number;
}) {
  const [state, formAction, pending] = useActionState(ratePlaceAction, initialState);
  const [selectedStars, setSelectedStars] = useState(initialStars);

  return (
    <form action={formAction} className="mt-3 space-y-2 border-t border-[#e7eff6] pt-3">
      <input type="hidden" name="placeId" value={placeId} />
      <input type="hidden" name="stars" value={selectedStars} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset>
          <legend className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#456d8c]">
            Califica el lugar
          </legend>
          <div className="flex items-center" role="group" aria-label="Elige de 1 a 5 estrellas para el lugar">
            {[1, 2, 3, 4, 5].map((stars) => (
              <button
                key={stars}
                type="button"
                aria-label={`${stars} estrella${stars === 1 ? "" : "s"} para el lugar`}
                aria-pressed={selectedStars === stars}
                onClick={() => setSelectedStars(stars)}
                className={`rounded-full px-1.5 py-1 text-xl leading-none transition hover:scale-110 ${
                  selectedStars >= stars
                    ? "text-[#f2b84b]"
                    : "text-[#b8cbd9] hover:text-[#f7d9a0]"
                }`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={pending || selectedStars === 0}
          className="rounded-full bg-[#3b6686] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-45"
        >
          {pending ? "Guardando…" : initialStars > 0 ? "Actualizar calificación" : "Calificar lugar"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
        <p aria-live="polite" className="font-semibold text-[#456d8c]">
          {selectedStars > 0
            ? `Seleccionaste ${selectedStars} de 5 estrellas`
            : "Elige cuántas estrellas dar"}
        </p>
        <p className="font-semibold text-[#6b8295]">
          {avgStars !== null
            ? `Promedio del lugar ${avgStars.toFixed(1)} / 5 · ${ratingCount} calificaciones`
            : "El lugar aún no tiene calificaciones"}
        </p>
      </div>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-[#8a4552]">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-xs font-semibold text-[#2f6b57]">
          {state.success}
        </p>
      )}
    </form>
  );
}
