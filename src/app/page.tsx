import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { loadFeed } from "@/lib/feed";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";

export default async function FeedPage() {
  const me = await getCurrentUser();
  const posts = await loadFeed(me?.id ?? null);

  return (
    <div className="space-y-4">
      {me ? (
        <section className="panel p-4">
          <PostComposer />
        </section>
      ) : (
        <section className="panel p-5 text-center">
          <h1 className="text-xl font-extrabold text-[#3b3550]">
            Una reputación que se construye entre personas.
          </h1>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-[#6b6480]">
            Después de una compra, un servicio o una colaboración, las personas pueden calificarse
            mutuamente. Comparte también tus publicaciones en tu perfil.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/signup" className="btn-primary px-5 py-2.5 text-sm">
              Crear cuenta
            </Link>
            <Link href="/about" className="btn-ghost px-5 py-2.5 text-sm">
              Por qué existe
            </Link>
          </div>
        </section>
      )}

      {posts.length === 0 ? (
        <section className="panel p-8 text-center">
          <p className="text-sm text-[#6b6480]">
            El feed está vacío. {me ? "Publica algo y empieza el experimento." : "Entra para publicar."}
          </p>
        </section>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            canRate={Boolean(me) && me!.id !== post.author.id}
            canComment={Boolean(me)}
            isAuthor={Boolean(me) && me!.id === post.author.id}
          />
        ))
      )}
    </div>
  );
}
