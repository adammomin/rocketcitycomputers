import "./style.css";
export const metadata = {
  metadataBase: new URL("https://rocketcitycomputers.com"),
  title: "Rocket City Computers",
  description: "Shop electronics for shipping or pickup by appointment.",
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
