import { pickup } from "../lib/pickup";
import "./style.css";
export const metadata = {
  metadataBase: new URL("https://rocketcitycomputers.com"),
  title: "Rocket City Computers | " + pickup.city,
  description:
    "Shop electronics for shipping or appointment pickup in " +
    pickup.city +
    ".",
  icons: { icon: "/mark.svg" },
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
