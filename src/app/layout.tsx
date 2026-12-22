import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { getSessionUser } from "@/lib/user-account.server";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-bengali",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "রিজালুল ফজর | Rijalul Fajr",
  description:
    "মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর ও তরুণদের নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তোলার অরাজনৈতিক কমিউনিটি প্ল্যাটফর্ম।",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      dir="ltr"
      className={`${hindSiliguri.variable} ${notoSansBengali.variable} ${plusJakarta.variable}`}
    >
      <head>
        {/* Material Symbols icon font, same as the Stitch design HTML. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-sage pb-16 font-sans text-ink antialiased md:pb-0">
        <AppHeader loggedIn={Boolean(await getSessionUser())} />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10"
        >
          {children}
        </main>
        <AppFooter />
      </body>
    </html>
  );
}
