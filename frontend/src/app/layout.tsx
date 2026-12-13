import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import LanguageCurrencyModal from "@/components/LanguageCurrencyModal";
import LoginModal from "@/components/LoginModal";
import SaveToListModal from "@/components/SaveToListModal";
import Toaster from "@/components/Toaster";
import WelcomeOffer from "@/components/WelcomeOffer";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Stayly – Vacation rentals, cabins, beach houses & more", template: "%s · Stayly" },
  description: "Find unique stays across India. Browse, book and host with Stayly.",
  applicationName: "Stayly",
  manifest: "/manifest.webmanifest",
  openGraph: { type: "website", siteName: "Stayly", title: "Stayly – unique stays across India" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icons/stayly.svg", apple: "/icons/stayly.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('stayly_theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <AppProvider>
          <Header />
          <div className="flex-1">{children}</div>
          <Footer />
          <LoginModal />
          <SaveToListModal />
          <WelcomeOffer />
          <LanguageCurrencyModal />
          <Toaster />
        </AppProvider>
      </body>
    </html>
  );
}
