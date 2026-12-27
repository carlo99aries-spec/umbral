"use client";

import { useState } from "react";
import { ratePostAction } from "@/lib/actions";

export function PostRatingForm({
  postId,
  initialStars,
  avgStars,
  ratingCount,
}: {
  postId: string;
  initialStars: number;
  avgStars: number | null;
  ratingCount: number;
}) {
  const [selectedStars, setSelectedStars] = useState(initialStars);
  const updating = initialStars > 0;

  return (
    <form action={ratePostAction} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="stars" value={selectedStars} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset>
          <legend className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#a49db8]">
            Califica esta publicación
          </legend>
          <div className="flex items-center" role="group" aria-label="Elige de 1 a 5 estrellas">
            {[1, 2, 3, 4, 5].map((stars) => (
              <button
                key={stars}
                type="button"
                aria-label={`${stars} estrella${stars === 1 ? "" : "s"}`}
                aria-pressed={selectedStars === stars}
                onClick={() => setSelectedStars(stars)}
                className={`rounded-full px-1.5 py-1 text-2xl leading-none transition hover:scale-110 ${
                  selectedStars >= stars
                    ? "text-[#f2b84b]"
                    : "text-[#e6e1ee] hover:text-[#f7d9a0]"
                }`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={selectedStars === 0}
          className="btn-primary px-4 py-2 text-xs"
        >
          {updating ? "Actualizar calificación" : "Enviar calificación"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
        <p aria-live="polite" className="font-semibold text-[#6b6480]">
          {selectedStars > 0
            ? `Seleccionaste ${selectedStars} de 5 estrellas`
            : "Elige cuántas estrellas dar"}
        </p>
        <p className="font-semibold text-[#a49db8]">
          {avgStars !== null
            ? `Promedio ${avgStars.toFixed(1)} / 5 · ${ratingCount} calificaciones`
            : "Aún sin calificaciones"}
        </p>
      </div>
    </form>
  );
}
