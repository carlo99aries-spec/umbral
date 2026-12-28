import { describe, expect, it } from "vitest";
import {
  mobileCommentSchema,
  mobileCreatePostSchema,
  mobileInteractionCodeSchema,
  mobileRatingSchema,
} from "../src/lib/mobile-post";

describe("mobileCreatePostSchema", () => {
  it("accepts text-only and selected-place posts", () => {
    expect(mobileCreatePostSchema.safeParse({ caption: "Hola Umbral", place: null }).success).toBe(true);
    expect(
      mobileCreatePostSchema.safeParse({
        caption: "",
        place: {
          osmId: "way:42",
          name: "Plaza",
          displayName: "Plaza, Tijuana, México",
          latitude: 32.5,
          longitude: -116.9,
        },
      }).success,
    ).toBe(true);
  });

  it("rejects empty posts and malformed place coordinates", () => {
    expect(mobileCreatePostSchema.safeParse({ caption: "", place: null }).success).toBe(false);
    expect(
      mobileCreatePostSchema.safeParse({
        caption: "Hola",
        place: {
          osmId: "way:42",
          name: "Plaza",
          displayName: "Plaza",
          latitude: 91,
          longitude: 0,
        },
      }).success,
    ).toBe(false);
  });
});

describe("mobileRatingSchema", () => {
  it("accepts one through five stars and rejects out-of-range values", () => {
    for (const stars of [1, 2, 3, 4, 5]) {
      expect(mobileRatingSchema.safeParse({ stars }).success).toBe(true);
    }
    for (const stars of [0, 6, 2.5, "5"]) {
      expect(mobileRatingSchema.safeParse({ stars }).success).toBe(false);
    }
  });
});

describe("mobileCommentSchema", () => {
  it("trims comments and enforces non-empty and length limits", () => {
    expect(mobileCommentSchema.parse({ body: "  buen lugar  " }).body).toBe("buen lugar");
    expect(mobileCommentSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(mobileCommentSchema.safeParse({ body: "x".repeat(501) }).success).toBe(false);
  });
});

describe("mobileInteractionCodeSchema", () => {
  it("accepts only the ten-character codes used by interaction tokens", () => {
    expect(mobileInteractionCodeSchema.safeParse("0123456789").success).toBe(true);
    expect(mobileInteractionCodeSchema.safeParse("012345678").success).toBe(false);
    expect(mobileInteractionCodeSchema.safeParse("012345678G").success).toBe(false);
    expect(mobileInteractionCodeSchema.safeParse("0123456789?x=1").success).toBe(false);
  });
});
