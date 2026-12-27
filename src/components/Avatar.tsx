import { initials } from "@/lib/format";
import Image from "next/image";

/** Shows the uploaded profile image or initials on the user's selected hue. */
export function Avatar({
  name,
  hue,
  imageUrl,
  size = 40,
  ring = false,
}: {
  name: string;
  hue: number;
  imageUrl?: string | null;
  size?: number;
  ring?: boolean;
}) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-extrabold select-none ${
        ring ? "ring-4 ring-white" : ""
      }`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, size * 0.36),
        color: "#3b3550",
        background: `linear-gradient(135deg, hsl(${hue} 62% 86%), hsl(${(hue + 40) % 360} 58% 78%))`,
        boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.7)",
      }}
      aria-hidden="true"
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        initials(name) || "?"
      )}
    </div>
  );
}
