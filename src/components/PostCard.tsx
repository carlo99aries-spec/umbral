import Link from "next/link";
import { Avatar } from "./Avatar";
import { ratePostAction, togglePostStarAction } from "@/lib/actions";
import { PostCommentForm } from "./PostCommentForm";
import { ShareButton } from "./ShareButton";
import { timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/feed";

/**
 * A feed card: author + their reputation, the image, the caption, and five
 * stars. The stars are content feedback — they never enter the author's
 * reputation number shown in the pill.
 */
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
  const mine = post.myStars ?? 0;

  return (
    <article id={`post-${post.id}`} className="panel overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-4">
        <Link href={`/u/${post.author.handle}`} className="shrink-0">
          <Avatar name={post.author.displayName} hue={post.author.avatarHue} size={42} />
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
          {post.imageUrl ? (
            // Remote images are user-supplied; keep them plain and contained.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt=""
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

      <div className="flex items-center justify-between px-3 pb-3 pt-2">
        {canRate ? (
          <form
            action={ratePostAction}
            aria-label="Valorar la publicación"
            className="flex items-center"
          >
            <input type="hidden" name="postId" value={post.id} />
            <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wide text-[#a49db8]">
              Puntuar
            </span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="submit"
                name="stars"
                value={n}
                aria-label={`${n} estrella${n === 1 ? "" : "s"}`}
                className={`rounded-full px-1.5 text-2xl leading-none transition hover:scale-110 ${
                  mine >= n ? "text-[#f2b84b]" : "text-[#e6e1ee] hover:text-[#f7d9a0]"
                }`}
              >
                ★
              </button>
            ))}
          </form>
        ) : isAuthor ? (
          <span className="px-2 text-xs font-semibold text-[#a49db8]">Tu publicación</span>
        ) : (
          <Link href="/login" className="px-2 text-xs font-semibold text-[#a49db8] hover:text-[#3b3550]">
            Entra para calificar
          </Link>
        )}

        <span className="pr-1 text-xs font-semibold text-[#a49db8]">
          {post.avgStars !== null ? `${post.avgStars.toFixed(1)} · ${post.ratingCount}` : "sin votos"}
        </span>
      </div>

      <div className="flex items-center gap-2 border-t border-[#f3eef6] px-4 py-3">
        {canRate ? (
          <form action={togglePostStarAction}>
            <input type="hidden" name="postId" value={post.id} />
            <button
              type="submit"
              aria-pressed={post.isStarred}
              aria-label={
                post.isStarred
                  ? `Quitar estrella. ${post.starCount} estrellas`
                  : `Dar estrella. ${post.starCount} estrellas`
              }
              className={`rounded-full px-3 py-2 text-sm font-extrabold transition ${
                post.isStarred
                  ? "bg-[#fbe3a6] text-[#7a5715]"
                  : "text-[#6b6480] hover:bg-[#faf7fb]"
              }`}
            >
              {post.isStarred ? "★ Te gusta" : "☆ Dar estrella"}{" "}
              <span className="tabular-nums">({post.starCount})</span>
            </button>
          </form>
        ) : isAuthor ? (
          <span className="px-3 py-2 text-xs font-semibold text-[#a49db8]">Tu publicación</span>
        ) : (
          <Link href="/login" className="px-3 py-2 text-xs font-semibold text-[#6b6480]">
            Entra para reaccionar
          </Link>
        )}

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
