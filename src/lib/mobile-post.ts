import { z } from "zod";

const placeSchema = z.object({
  osmId: z.string().regex(/^(node|way|relation):\d+$/),
  name: z.string().trim().min(1).max(200),
  displayName: z.string().trim().min(1).max(500),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export const mobileCreatePostSchema = z.object({
  caption: z.string().trim().max(280, "El texto no puede superar 280 caracteres"),
  place: placeSchema.nullable(),
}).refine(({ caption, place }) => caption.length > 0 || place !== null, {
  message: "Escribe algo o agrega una ubicación",
});

export const mobileRatingSchema = z.object({
  stars: z.number().int().min(1).max(5),
});

export const mobileInteractionCodeSchema = z.string().regex(/^[a-f0-9]{10}$/);

export const mobileCommentSchema = z.object({
  body: z.string().trim().min(1, "Escribe un comentario").max(500, "Máximo 500 caracteres"),
});
