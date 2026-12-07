import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/seo";

const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-cormorant", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Medousa Developers Realty | Michigan Real Estate", template: "%s | Medousa Developers Realty" },
  description:
    "Discover exceptional Michigan homes for sale with Medousa Developers Realty — a modern brokerage offering a more personal approach to buying and selling real estate.",
  icons: { icon: "/brand/medousa-logo.png", apple: "/brand/medousa-logo.png" },
  openGraph: { siteName: "Medousa Developers Realty", type: "website", locale: "en_US", images: ["/brand/medousa-logo.png"] },
};

export const viewport: Viewport = { themeColor: "#840029", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${manrope.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
