import type { NextRequest } from "next/server";
import { processOrder } from "../../../../lib/order-api";
export function POST(req: NextRequest) {
  return processOrder(req, "capture");
}
