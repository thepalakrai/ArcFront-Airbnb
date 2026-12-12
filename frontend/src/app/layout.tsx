import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import LanguageCurrencyModal from "@/components/LanguageCurrencyModal";
import LoginModal from "@/components/LoginModal";
import Toaster from "@/components/Toaster";

export const metadata: Metadata = {
  title: "Stayly – Vacation rentals, cabins, beach houses & more",
  description: "Find unique stays across India. Browse, book and host with Stayly.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <AppProvider>
          <Header />
          <div className="flex-1">{children}</div>
          <Footer />
          <LoginModal />
          <LanguageCurrencyModal />
          <Toaster />
        </AppProvider>
      </body>
    </html>
  );
}
