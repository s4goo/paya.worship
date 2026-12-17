import type { Metadata, Viewport } from "next";
import { Gaegu, IBM_Plex_Sans_KR } from "next/font/google";
import { DEVICE_BOOT_SCRIPT } from "@/lib/device";
import { MaintenanceWatch } from "@/components/maintenance-watch";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-plex",
  display: "swap",
});

const gaegu = Gaegu({
  weight: ["400", "700"],
  variable: "--font-gaegu",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: {
    default: "Paya",
    template: "%s - Paya",
  },
  description: "찬양팀 예배 콘티",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" data-device="desktop" suppressHydrationWarning className={`${plex.variable} ${gaegu.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DEVICE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}<MaintenanceWatch /></body>
    </html>
  );
}
