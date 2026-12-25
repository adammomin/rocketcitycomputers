import { readFile } from "node:fs/promises";
import { transaction, demo } from "../../../lib/db";
import { session } from "../../../lib/session";
import { NextRequest } from "next/server";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (
    demo() &&
    /^[a-f0-9-]{36}\.webp$/.test(file) &&
    transaction((s) =>
      s.units.some(
        (u) =>
          (["listed", "sold"].includes(u.stage) ||
            session(s, req.cookies.get("session")?.value || "")?.admin) &&
          u.photos.some(
            (p) =>
              p.url === "/photo/" + file ||
              p.url === "/uploads/products/" + file,
          ),
      ),
    )
  )
    return new Response(
      new Uint8Array(
        await readFile("public/uploads/products/" + file).catch(() =>
          readFile(".local/photos/" + file),
        ),
      ),
      {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
        },
      },
    );
  return new Response(null, { status: 404 });
}
