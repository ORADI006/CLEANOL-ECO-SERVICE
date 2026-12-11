import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLEANOL ECO SERVICE",
  description:
    "Collecte de déchets et assainissement de proximité à Lubumbashi.",
};

export const viewport: Viewport = {
  themeColor: "#f4f8f5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <div className="bg-aurora" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
