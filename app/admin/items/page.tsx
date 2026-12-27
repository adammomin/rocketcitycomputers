import { cookies } from "next/headers";
import Link from "next/link";
import {
  adminCookie,
  inventoryRequest,
  type AdminItem,
} from "../../../lib/inventory";
import { storeEnabled } from "../../../lib/store";
import { Inventory, SignIn } from "./editor";
import styles from "./items.module.css";
export const metadata = {
  title: "Inventory | Rocket City Computers",
  robots: { index: false, follow: false },
};
export default async function Items({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string }>;
}) {
  const token = (await cookies()).get(adminCookie)?.value;
  const response =
    token && storeEnabled()
      ? await inventoryRequest(token).catch(() => null)
      : null;
  const items: AdminItem[] | null = response?.ok ? await response.json() : null;
  return (
    <main className={styles.page}>
      <Link href="/">← Rocket City Computers</Link>
      {items ? (
        <Inventory
          items={items}
          edit={(await searchParams).edit}
          saved={(await searchParams).saved}
        />
      ) : storeEnabled() ? (
        <SignIn />
      ) : (
        <p>Inventory administration requires a connected store database.</p>
      )}
    </main>
  );
}
