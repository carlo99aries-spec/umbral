"use client";

import { useActionState, useEffect, useRef, useState, type ChangeEvent } from "react";
import { createPostAction, type ActionState } from "@/lib/actions";
import { PlacePicker, type SelectedPlace } from "@/components/PlacePicker";

const initialState: ActionState = {};
const MAX_FILE_BYTES = 25 * 1024 * 1024;
type MediaKind = "image" | "video";
type IconKind = "text" | "image" | "video" | "place" | "link";

interface UploadSuccess {
  url: string;
  mediaType: MediaKind;
}

function isUploadSuccess(value: unknown): value is UploadSuccess {
  return (
    typeof value === "object" &&
    value !== null &&
    "url" in value &&
    typeof value.url === "string" &&
    "mediaType" in value &&
    (value.mediaType === "image" || value.mediaType === "video")
  );
}

function responseError(value: unknown): string {
  return typeof value === "object" && value !== null && "error" in value && typeof value.error === "string"
    ? value.error
    : "No se pudo subir el archivo";
}

function ComposerIcon({ kind }: { kind: IconKind }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      {kind === "text" && <path d="M4 6h16M4 12h16M4 18h10" />}
      {kind === "image" && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </>
      )}
      {kind === "video" && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="m10 9 5 3-5 3z" />
        </>
      )}
      {kind === "place" && (
        <>
          <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.5" />
        </>
      )}
      {kind === "link" && (
        <>
          <path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
          <path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1.1-1.1" />
        </>
      )}
    </svg>
  );
}

export function PostComposer() {
  const [state, formAction, pending] = useActionState(createPostAction, initialState);
  const [caption, setCaption] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<MediaKind>("image");
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(null);
  const [showCaption, setShowCaption] = useState(false);
  const [showLocation, setShowLocation] = useState(false);
  const [showMediaLink, setShowMediaLink] = useState(false);
  const [placePickerKey, setPlacePickerKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const isUploadedFile = mediaUrl.startsWith("/uploads/");
  const canPublish = Boolean(caption.trim() || mediaUrl || selectedPlace);

  useEffect(() => {
    if (!state.success) return;
    setCaption("");
    setMediaUrl("");
    setMediaType("image");
    setSelectedPlace(null);
    setShowCaption(false);
    setShowLocation(false);
    setShowMediaLink(false);
    setPlacePickerKey((key) => key + 1);
    setUploadMessage("");
    if (imageInput.current) imageInput.current.value = "";
    if (videoInput.current) videoInput.current.value = "";
  }, [state]);

  async function uploadMedia(event: ChangeEvent<HTMLInputElement>, expectedKind: MediaKind) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";

    if (!file.type.startsWith(`${expectedKind}/`)) {
      setUploadMessage("El archivo no coincide con el tipo seleccionado");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadMessage("El archivo supera el límite de 25 MB");
      return;
    }

    setUploading(true);
    setUploadMessage("Subiendo archivo…");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/media/upload", { method: "POST", body });
      const payload: unknown = await response.json();

      if (!response.ok) {
        setUploadMessage(responseError(payload));
        return;
      }
      if (!isUploadSuccess(payload)) {
        setUploadMessage("El servidor devolvió una respuesta de subida inválida");
        return;
      }

      setMediaUrl(payload.url);
      setMediaType(payload.mediaType);
      setShowMediaLink(false);
      setUploadMessage("Archivo listo para publicar");
    } catch {
      setUploadMessage("No se pudo subir. Revisa tu conexión e intenta de nuevo");
    } finally {
      setUploading(false);
    }
  }

  function iconButton(kind: IconKind, label: string, active: boolean, onClick: () => void) {
    return (
      <button
        key={kind}
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        disabled={uploading || pending}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition disabled:opacity-40 ${
          active
            ? "bg-[#f7d3dd] text-[#3b3550]"
            : "bg-[#faf7fb] text-[#6b6480] hover:bg-[#f3eef6]"
        }`}
      >
        <ComposerIcon kind={kind} />
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <textarea
        name="caption"
        rows={3}
        maxLength={280}
        placeholder="¿Qué quieres compartir hoy?"
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
        hidden={!showCaption}
        className="field resize-none"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          {iconButton("text", "Agregar texto", showCaption, () => setShowCaption((value) => !value))}
          {iconButton("image", "Agregar foto", false, () => imageInput.current?.click())}
          {iconButton("video", "Agregar video", false, () => videoInput.current?.click())}
          {iconButton(
            "place",
            "Agregar ubicación",
            showLocation || Boolean(selectedPlace),
            () => setShowLocation((value) => !value),
          )}
          {iconButton("link", "Pegar enlace de medio", showMediaLink, () =>
            setShowMediaLink((value) => !value),
          )}
        </div>
        <button
          type="submit"
          disabled={pending || uploading || !canPublish}
          className="btn-primary shrink-0 px-5 py-2.5 text-sm"
        >
          {pending ? "Publicando…" : uploading ? "Subiendo…" : "Publicar"}
        </button>
      </div>

      <input
        ref={imageInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => uploadMedia(event, "image")}
        className="hidden"
      />
      <input
        ref={videoInput}
        type="file"
        accept="video/mp4,video/webm"
        onChange={(event) => uploadMedia(event, "video")}
        className="hidden"
      />
      <input type="hidden" name="imageUrl" value={mediaType === "image" ? mediaUrl : ""} />
      <input type="hidden" name="videoUrl" value={mediaType === "video" ? mediaUrl : ""} />

      {showMediaLink && (
        <div className="flex gap-2">
          <select
            value={mediaType}
            onChange={(event) => setMediaType(event.target.value === "video" ? "video" : "image")}
            disabled={isUploadedFile}
            className="field w-28 text-xs"
            aria-label="Tipo de medio del enlace"
          >
            <option value="image">Imagen</option>
            <option value="video">Video</option>
          </select>
          <input
            type="url"
            value={isUploadedFile ? "" : mediaUrl}
            onChange={(event) => setMediaUrl(event.target.value)}
            placeholder="Enlace directo a imagen o video"
            className="field min-w-0 flex-1 text-xs"
          />
        </div>
      )}

      {mediaUrl && (
        <div className="relative overflow-hidden rounded-xl bg-[#faf7fb]">
          {mediaType === "video" ? (
            <video
              src={mediaUrl}
              controls
              playsInline
              preload="metadata"
              className="max-h-56 w-full"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mediaUrl}
              alt="Vista previa de la imagen"
              className="max-h-56 w-full object-contain"
            />
          )}
          <button
            type="button"
            onClick={() => {
              setMediaUrl("");
              setUploadMessage("");
            }}
            className="absolute right-2 top-2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#3b3550]"
          >
            Quitar medio
          </button>
        </div>
      )}
      {uploadMessage && (
        <p role="status" className="text-xs font-semibold text-[#6b6480]">
          {uploadMessage}
        </p>
      )}
      {(mediaUrl.startsWith("/uploads/") || showMediaLink) && (
        <p className="text-[10px] text-[#a49db8]">
          JPG, PNG, WebP, GIF, MP4 o WebM · máximo 25 MB. Los archivos se guardan localmente para
          desarrollo; configura almacenamiento externo antes de desplegar.
        </p>
      )}

      {showLocation && (
        <PlacePicker
          key={placePickerKey}
          selected={selectedPlace}
          onChange={setSelectedPlace}
        />
      )}
      {selectedPlace && !showLocation && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#d6e8f7] px-3 py-2">
          <span className="truncate text-xs font-bold text-[#2f5c80]">
            Ubicación: {selectedPlace.name}
          </span>
          <button
            type="button"
            onClick={() => setSelectedPlace(null)}
            className="shrink-0 text-xs font-bold text-[#456d8c]"
          >
            Quitar
          </button>
        </div>
      )}
      <input type="hidden" name="placeOsmId" value={selectedPlace?.osmId ?? ""} />
      <input type="hidden" name="placeName" value={selectedPlace?.name ?? ""} />
      <input type="hidden" name="placeDisplayName" value={selectedPlace?.displayName ?? ""} />
      <input type="hidden" name="placeLatitude" value={selectedPlace?.latitude ?? ""} />
      <input type="hidden" name="placeLongitude" value={selectedPlace?.longitude ?? ""} />

      {state.error && (
        <p role="alert" className="rounded-2xl bg-[#f7d3dd] px-3 py-2 text-xs font-semibold text-[#8a4552]">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="rounded-2xl bg-[#cdebe0] px-3 py-2 text-xs font-semibold text-[#2f6b57]">
          {state.success}
        </p>
      )}
    </form>
  );
}
