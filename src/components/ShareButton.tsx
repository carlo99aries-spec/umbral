"use client";

import { useState } from "react";

export function ShareButton({
  postId,
  handle,
  caption,
}: {
  postId: string;
  handle: string;
  caption: string;
}) {
  const [message, setMessage] = useState("");
  const [manualUrl, setManualUrl] = useState("");

  async function sharePost() {
    const url = new URL(`/u/${handle}#post-${postId}`, window.location.origin).toString();
    setMessage("");
    setManualUrl("");

    if (navigator.share) {
      try {
        await navigator.share({ title: `Publicación de @${handle}`, text: caption, url });
        setMessage("Enlace compartido");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setManualUrl(url);
        setMessage("No se pudo compartir. Copia el enlace:");
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setMessage("Enlace copiado");
    } catch {
      setManualUrl(url);
      setMessage("No se pudo copiar. Copia el enlace:");
    }
  }

  return (
    <div className="ml-auto text-right">
      <button
        type="button"
        onClick={sharePost}
        className="rounded-full px-3 py-2 text-sm font-bold text-[#6b6480] hover:bg-[#faf7fb]"
      >
        Compartir
      </button>
      {message && (
        <p role="status" className="mt-1 text-[10px] text-[#6b6480]">
          {message}
        </p>
      )}
      {manualUrl && (
        <input
          aria-label="Enlace para compartir"
          readOnly
          value={manualUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="field mt-1 text-[10px]"
        />
      )}
    </div>
  );
}
