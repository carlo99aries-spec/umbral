import Link from "next/link";
import { Avatar } from "./Avatar";
import { PostCommentForm } from "./PostCommentForm";
import { PostRatingForm } from "./PostRatingForm";
import { PlaceRatingForm } from "./PlaceRatingForm";
import { ShareButton } from "./ShareButton";
import { timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/feed";

export function PostCard({
  post,
  canRate,
  canComment,
  isAuthor = false,
}: {
  post: FeedPost;
  canRate: boolean;
  canComment: boolean;
  isAuthor?: boolean;
}) {
  return (
    <article id={`post-${post.id}`} className="panel overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-4">
        <Link href={`/u/${post.author.handle}`} className="shrink-0">
          <Avatar
            name={post.author.displayName}
            hue={post.author.avatarHue}
            imageUrl={post.author.avatarUrl}
            size={42}
          />
        </Link>

        <div className="min-w-0 flex-1">
          <Link
            href={`/u/${post.author.handle}`}
            className="block truncate text-[15px] font-extrabold text-[#3b3550] hover:underline"
          >
            {post.author.displayName}
          </Link>
          <p className="truncate text-xs font-semibold text-[#a49db8]">
            @{post.author.handle} · {timeAgo(post.createdAt)}
          </p>
        </div>

        <Link
          href={`/u/${post.author.handle}`}
          className="pill shrink-0 bg-[#fbe3a6] px-2.5 py-1 text-xs font-extrabold text-[#7a5715]"
          title="Reputación por interacciones verificadas"
        >
          {post.author.score.toFixed(1)} ★
        </Link>
      </div>

      <div className="px-4 pt-3">
        <div
          className="grid place-items-center overflow-hidden rounded-[20px]"
          style={{
            height: 232,
            background: `linear-gradient(135deg, hsl(${post.hue} 70% 88%), hsl(${(post.hue + 50) % 360} 62% 82%))`,
          }}
        >
          {post.videoUrl ? (
            <video
              src={post.videoUrl}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full object-contain"
            />
          ) : post.imageUrl ? (
            // Remote images are user-supplied; keep them plain and contained.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt={post.caption || "Imagen de la publicación"}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <span className="text-5xl opacity-30" aria-hidden="true">
              ✿
            </span>
          )}
        </div>
      </div>

      {post.caption && (
        <p className="px-4 pt-3 text-[14px] leading-relaxed text-[#3b3550]">{post.caption}</p>
      )}

      {post.place && (
        <section className="mx-4 mt-3 rounded-[20px] bg-[#eef5fa] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#6b8295]">
                Lugar de esta publicación
              </p>
              <h2 className="mt-1 text-base font-extrabold text-[#2f5c80]">{post.place.name}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#456d8c]">
                {post.place.displayName}
              </p>
            </div>
            <a
              href={`https://www.openstreetmap.org/?mlat=${post.place.latitude}&mlon=${post.place.longitude}#map=17/${post.place.latitude}/${post.place.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#3b6686]"
            >
              Ver mapa
            </a>
          </div>
          <p className="mt-2 text-[10px] text-[#6b8295]">
            Esta calificación es del lugar, no modifica la reputación del autor.
          </p>
          {canComment ? (
            <PlaceRatingForm
              placeId={post.place.id}
              initialStars={post.place.myStars ?? 0}
              avgStars={post.place.avgStars}
              ratingCount={post.place.ratingCount}
            />
          ) : (
            <div className="mt-3 border-t border-[#e7eff6] pt-3">
              <p className="text-sm font-extrabold text-[#3b6686]">
                {post.place.avgStars !== null
                  ? `★ ${post.place.avgStars.toFixed(1)} / 5`
                  : "Aún sin calificaciones"}
                {post.place.ratingCount > 0 && (
                  <span className="ml-1 text-xs font-semibold">
                    · {post.place.ratingCount} calificaciones
                  </span>
                )}
              </p>
              <Link href="/login" className="mt-1 inline-block text-xs font-semibold text-[#456d8c]">
                Entra para calificar este lugar
              </Link>
            </div>
          )}
          <p className="mt-2 text-[10px] text-[#6b8295]">Datos de mapa © OpenStreetMap</p>
        </section>
      )}

      <div className="border-t border-[#f3eef6] px-4 py-3">
        {canRate ? (
          <PostRatingForm
            postId={post.id}
            initialStars={post.myStars ?? 0}
            avgStars={post.avgStars}
            ratingCount={post.ratingCount}
          />
        ) : isAuthor ? (
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#a49db8]">
            <span>Tu publicación</span>
            <RatingSummary avgStars={post.avgStars} ratingCount={post.ratingCount} />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Link href="/login" className="text-xs font-semibold text-[#6b6480]">
              Entra para calificar
            </Link>
            <RatingSummary avgStars={post.avgStars} ratingCount={post.ratingCount} />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-[#f3eef6] px-4 py-3">
        <a
          href={`#comments-${post.id}`}
          className="rounded-full px-3 py-2 text-sm font-bold text-[#6b6480] hover:bg-[#faf7fb]"
        >
          Comentarios {post.comments.length}
        </a>

        <ShareButton postId={post.id} handle={post.author.handle} caption={post.caption} />
      </div>

      <section id={`comments-${post.id}`} className="border-t border-[#f3eef6] px-4 py-3">
        {post.comments.length > 0 && (
          <ul className="mb-3 space-y-3">
            {post.comments.map((comment) => (
              <li key={comment.id} className="text-sm">
                <Link
                  href={`/u/${comment.author.handle}`}
                  className="font-extrabold text-[#3b3550] hover:underline"
                >
                  {comment.author.displayName}
                </Link>
                <span className="ml-2 whitespace-pre-wrap text-[#6b6480]"> {comment.body}</span>
                <span className="ml-2 text-[10px] text-[#a49db8]">
                  {timeAgo(comment.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {canComment ? (
          <PostCommentForm postId={post.id} />
        ) : (
          <Link href="/login" className="text-xs font-semibold text-[#6b6480] hover:underline">
            Entra para comentar
          </Link>
        )}
      </section>
    </article>
  );
}

function RatingSummary({
  avgStars,
  ratingCount,
}: {
  avgStars: number | null;
  ratingCount: number;
}) {
  return (
    <span className="text-xs font-semibold text-[#a49db8]">
      {avgStars !== null
        ? `Promedio ${avgStars.toFixed(1)} / 5 · ${ratingCount} calificaciones`
        : "Aún sin calificaciones"}
    </span>
  );
}
