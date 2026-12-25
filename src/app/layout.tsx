import type { Metadata, Viewport } from "next";
import { Funnel_Display, Inter } from "next/font/google";
import { signedInScript } from "@/components/signed-in";
import { SITE } from "@/components/site/links";
import { themeScript } from "@/components/site/theme-script";
import "@/styles/globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const funnelDisplay = Funnel_Display({ variable: "--font-funnel-display", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  openGraph: { siteName: "Graphnest", type: "website" },
  title: { default: "Graphnest: map things and how they connect", template: "%s · Graphnest" },
  description: "An infinite canvas for anything made of connections: your work, your notes, your family, a game’s lore. Free and open source.",
};

// On phones the page shrinks when the keyboard opens, so the field being typed in stays in view.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${funnelDisplay.variable}`} suppressHydrationWarning>
      <body>
        {/* Not in <head>: Netlify adds a comment there, and React then rebuilds the whole page, losing what this script set. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript + ";" + signedInScript }} />
        {children}
      </body>
    </html>
  );
}
