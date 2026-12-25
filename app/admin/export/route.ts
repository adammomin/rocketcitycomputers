import { NextRequest } from "next/server";
import { demo, transaction } from "../../../lib/db";
import { session } from "../../../lib/session";
import { csv } from "../../../lib/csv";
export function GET(req: NextRequest) {
  const data =
    demo() &&
    transaction((s) =>
      session(s, req.cookies.get("session")?.value || "")?.admin
        ? csv(s)
        : null,
    );
  if (!data) return new Response(null, { status: 403 });
  return new Response(data, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=inventory.csv",
      "Cache-Control": "no-store",
    },
  });
}
