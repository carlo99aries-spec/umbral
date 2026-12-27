import { prisma } from "./db";
import { loadProfile } from "./profile";
import type { Tier } from "./reputation";

export interface FeedAuthor {
  id: string;
  handle: string;
  displayName: string;
  avatarHue: number;
  avatarUrl: string | null;
  score: number;
  tier: Tier;
}

export interface FeedPost {
  id: string;
  caption: string;
  imageUrl: string | null;
  videoUrl: string | null;
  hue: number;
  createdAt: Date;
  author: FeedAuthor;
  /** Mean of the stars the post received. Content signal, not reputation. */
  avgStars: number | null;
  ratingCount: number;
  /** Stars this viewer already gave, if any. */
  myStars: number | null;
  place: {
    id: string;
    name: string;
    displayName: string;
    latitude: number;
    longitude: number;
    avgStars: number | null;
    ratingCount: number;
    myStars: number | null;
  } | null;
  comments: Array<{
    id: string;
    body: string;
    createdAt: Date;
    author: Pick<FeedAuthor, "handle" | "displayName" | "avatarHue">;
  }>;
}

/**
 * Feed loader.
 *
 * Note the deliberate separation: a post's stars are content feedback. They do
 * NOT enter the author's reputation, which comes only from verified 1:1
 * interactions. One profile lookup per distinct author — cheap at this scale,
 * and the obvious thing to cache if the feed grows.
 */
export async function loadFeed(
  viewerId: string | null,
  options: { take?: number; authorId?: string } = {},
): Promise<FeedPost[]> {
  const { take = 20, authorId } = options;
  const posts = await prisma.post.findMany({
    where: authorId ? { authorId } : undefined,
    orderBy: { createdAt: "desc" },
    take,
    include: {
      author: true,
      ratings: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: { handle: true, displayName: true, avatarHue: true },
          },
        },
      },
      place: { include: { ratings: true } },
    },
  });

  const authors = new Map<string, FeedAuthor>();

  for (const post of posts) {
    if (authors.has(post.authorId)) continue;

    const profile = await loadProfile(post.author.handle);

    authors.set(post.authorId, {
      id: post.authorId,
      handle: post.author.handle,
      displayName: post.author.displayName,
      avatarHue: post.author.avatarHue,
      avatarUrl: post.author.avatarUrl,
      score: profile?.score.score ?? 3.5,
      tier:
        profile?.tier ??
        ({
          name: "BRONZE",
          label: "Bronce",
        } as Tier),
    });
  }

  return posts.map((post) => {
    const count = post.ratings.length;
    const sum = post.ratings.reduce((acc, r) => acc + r.stars, 0);
    const mine = viewerId ? post.ratings.find((r) => r.raterId === viewerId) : undefined;
    const placeRatingCount = post.place?.ratings.length ?? 0;
    const placeRatingSum = post.place?.ratings.reduce((acc, rating) => acc + rating.stars, 0) ?? 0;
    const myPlaceRating = viewerId
      ? post.place?.ratings.find((rating) => rating.raterId === viewerId)
      : undefined;

    return {
      id: post.id,
      caption: post.caption,
      imageUrl: post.imageUrl,
      videoUrl: post.videoUrl,
      hue: post.hue,
      createdAt: post.createdAt,
      author: authors.get(post.authorId)!,
      avgStars: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
      ratingCount: count,
      myStars: mine?.stars ?? null,
      place: post.place
        ? {
            id: post.place.id,
            name: post.place.name,
            displayName: post.place.displayName,
            latitude: post.place.latitude,
            longitude: post.place.longitude,
            avgStars:
              placeRatingCount > 0
                ? Math.round((placeRatingSum / placeRatingCount) * 10) / 10
                : null,
            ratingCount: placeRatingCount,
            myStars: myPlaceRating?.stars ?? null,
          }
        : null,
      comments: post.comments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        author: comment.user,
      })),
    };
  });
}
