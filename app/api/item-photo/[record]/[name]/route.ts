import { mysqlEnabled } from "../../../../../lib/store";
import { backend } from "../../../../../lib/inventory";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ record: string; name: string }> },
) {
  const { record, name } = await params;
  if (!/^[a-z0-9]{15}$/.test(record) || !/^[-\w]+\.webp$/.test(name))
    return new Response(null, { status: 404 });
  if (mysqlEnabled())
    return (await import("../../../../../lib/mysql")).image(
      "/api/item-photo/" + record + "/" + name,
    );
  const r = await fetch(backend("/api/files/products/" + record + "/" + name), {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  }).catch(() => null);
  if (!r?.ok || r.headers.get("content-type") !== "image/webp")
    return new Response(null, { status: 404 });
  return new Response(r.body, {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
