"use client";

import Image from "next/image";
import { useActionState, useRef, useState, type ChangeEvent } from "react";
import { updateProfileAction, type ActionState } from "@/lib/actions";
import { Avatar } from "@/components/Avatar";

const initial: ActionState = {};

const BIO_MAX = 280;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
type ImageTarget = "avatar" | "cover";

interface UploadedImage {
  url: string;
  mediaType: "image";
}

function isUploadedImage(value: unknown): value is UploadedImage {
  return (
    typeof value === "object" &&
    value !== null &&
    "url" in value &&
    typeof value.url === "string" &&
    value.url.startsWith("/uploads/") &&
    "mediaType" in value &&
    value.mediaType === "image"
  );
}

function uploadErrorMessage(value: unknown): string {
  return typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
    ? value.error
    : "No se pudo subir la imagen";
}

export function ProfileForm({
  displayName,
  bio,
  avatarHue,
  avatarUrl: initialAvatarUrl,
  coverUrl: initialCoverUrl,
}: {
  displayName: string;
  bio: string;
  avatarHue: number;
  avatarUrl: string | null;
  coverUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);

  const [name, setName] = useState(displayName);
  const [text, setText] = useState(bio);
  const [hue, setHue] = useState(avatarHue);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl ?? "");
  const [coverUrl, setCoverUrl] = useState(initialCoverUrl ?? "");
  const [uploading, setUploading] = useState<ImageTarget | null>(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploadError, setUploadError] = useState("");
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  async function uploadImage(event: ChangeEvent<HTMLInputElement>, target: ImageTarget) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    setUploadStatus("");
    setUploadError("");

    if (!file.type.startsWith("image/")) {
      setUploadError("Selecciona un archivo de imagen");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError("La imagen supera el límite de 25 MB");
      return;
    }

    setUploading(target);
    setUploadStatus("Subiendo imagen…");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/media/upload", { method: "POST", body });
      const payload: unknown = await response.json();

      if (!response.ok) {
        setUploadError(uploadErrorMessage(payload));
        return;
      }
      if (!isUploadedImage(payload)) {
        setUploadError("El servidor devolvió una respuesta de subida inválida");
        return;
      }

      if (target === "avatar") setAvatarUrl(payload.url);
      else setCoverUrl(payload.url);
      setUploadStatus("Imagen cargada. Guarda los cambios para aplicarla.");
    } catch {
      setUploadError("No se pudo subir. Revisa tu conexión e intenta de nuevo");
    } finally {
      setUploading(null);
    }
  }

  return (
    <form action={formAction} className="space-y-3.5">
      <input type="hidden" name="avatarUrl" value={avatarUrl} />
      <input type="hidden" name="coverUrl" value={coverUrl} />

      <div>
        <p className="text-sm font-extrabold text-[#06263a]">Foto de perfil y portada</p>
        <p className="mt-1 text-xs text-[#35566d]">Estas imágenes son visuales; no se califican.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-2xl border border-white/60 bg-white/45 p-3">
          <div className="flex items-center gap-3">
            <Avatar
              name={name || displayName}
              hue={hue}
              imageUrl={avatarUrl || null}
              size={64}
              ring
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#06263a]">Foto de perfil</p>
              <p className="text-[11px] text-[#35566d]">Se muestra junto a tus publicaciones.</p>
            </div>
          </div>
          <input
            ref={avatarInput}
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={(event) => uploadImage(event, "avatar")}
            className="hidden"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => avatarInput.current?.click()}
              disabled={pending || uploading !== null}
              className="btn-ghost px-3 py-2 text-xs"
            >
              {uploading === "avatar" ? "Subiendo…" : "Elegir foto"}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl("")}
                disabled={pending || uploading !== null}
                className="btn-ghost px-3 py-2 text-xs"
              >
                Quitar
              </button>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-white/60 bg-white/45 p-3">
          <p className="mb-2 text-xs font-extrabold text-[#06263a]">Foto de portada</p>
          <div className="relative aspect-[3/1] overflow-hidden rounded-xl bg-gradient-to-r from-[#cfe8f5] via-[#3f7fd9] to-[#8b7cf6]">
            {coverUrl && (
              <Image
                src={coverUrl}
                alt=""
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, 260px"
                className="object-cover"
              />
            )}
          </div>
          <input
            ref={coverInput}
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={(event) => uploadImage(event, "cover")}
            className="hidden"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => coverInput.current?.click()}
              disabled={pending || uploading !== null}
              className="btn-ghost px-3 py-2 text-xs"
            >
              {uploading === "cover" ? "Subiendo…" : "Elegir portada"}
            </button>
            {coverUrl && (
              <button
                type="button"
                onClick={() => setCoverUrl("")}
                disabled={pending || uploading !== null}
                className="btn-ghost px-3 py-2 text-xs"
              >
                Quitar
              </button>
            )}
          </div>
        </section>
      </div>

      {uploadError && (
        <p role="alert" className="rounded-2xl bg-[#f7d3dd] px-3 py-2 text-xs font-semibold text-[#8a4552]">
          {uploadError}
        </p>
      )}
      {uploadStatus && (
        <p role="status" className="rounded-2xl bg-[#cdebe0] px-3 py-2 text-xs font-semibold text-[#2f6b57]">
          {uploadStatus}
        </p>
      )}
      <p className="text-[10px] leading-relaxed text-[#35566d]">
        JPG, PNG, WebP o GIF · hasta 25 MB. El guardado de archivos es local para desarrollo.
      </p>

      <label className="block">
        <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#35566d]">
          Nombre
        </span>
        <input
          name="displayName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={48}
          required
          className="field text-sm"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#35566d]">
          Bio
          <span className={`normal-case tracking-normal ${text.length > BIO_MAX ? "text-[#8a4552]" : ""}`}>
            {text.length}/{BIO_MAX}
          </span>
        </span>
        <textarea
          name="bio"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={BIO_MAX}
          placeholder="Una línea sobre ti. Nada de currículum."
          className="field resize-none text-sm leading-relaxed"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#35566d]">
          Color del avatar si no usas una foto
        </span>
        <input
          type="range"
          name="avatarHue"
          min={0}
          max={359}
          value={hue}
          onChange={(e) => setHue(Number(e.target.value))}
          className="w-full"
          style={{ accentColor: `hsl(${hue} 58% 62%)` }}
          aria-label="Matiz del avatar"
        />
      </label>

      {state.error && (
        <p className="rounded-2xl bg-[#f7d3dd] px-4 py-3 text-sm font-semibold text-[#8a4552]">
          {state.error}
        </p>
      )}

      {state.success && (
        <p
          role="status"
          className="rounded-2xl bg-[#cdebe0] px-4 py-3 text-sm font-semibold text-[#2f6b57]"
        >
          {state.success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-primary w-full px-5 py-3 text-sm sm:w-auto"
      >
        {pending ? "Guardando…" : "Guardar cambios"}
      </button>
    </form>
  );
}
