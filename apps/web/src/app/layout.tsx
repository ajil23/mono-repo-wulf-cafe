import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { QueryProvider } from "@/lib/providers/QueryProvider";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "700"] });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://cafe.wulfgym.id"),
  title: "WulfCafe - Cafe Modern dengan QR Ordering",
  description: "Pesan menu favorite Anda dengan mudah melalui QR code",
  icons: {
    icon: "/logo/wulflogo.webp",
  },
  openGraph: {
    title: "WulfCafe",
    description: "Cafe modern dengan sistem pemesanan QR code",
    url: "https://cafe.wulfgym.id",
    siteName: "WulfCafe",
    images: [
      {
        url: "/logo/wulflogo.png",
        width: 1200,
        height: 630,
        alt: "WulfCafe",
      },
    ],
    locale: "id_ID",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#92400e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={inter.className}>
      <body className={poppins.className}>
        <QueryProvider>
          {children}
          <Toaster position="top-center" richColors />
        </QueryProvider>
      </body>
    </html>
  );
}
