import { HERO_MOSQUE_JPEG_BASE64 } from "@/lib/hero-mosque-image";

export function GET() {
  return new Response(Buffer.from(HERO_MOSQUE_JPEG_BASE64, "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
