import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./components/AuthProvider";
import { SearchProvider } from "./context/SearchContext";
import BackButtonHandler from "./components/BackButtonHandler";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Green Woods PMS",
  manifest: "/manifest.webmanifest",
  description: "Green Woods Villa Stays — booking and guest information.",
  openGraph: {
    title: "Green Woods Villa Stays",
    description: "Welcome to Green Woods. Your villa booking details and guest information.",
    images: [{ url: "/green-woods-share.svg", width: 1200, height: 630, alt: "Green Woods Villa Stays" }],
    siteName: "Green Woods",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Green Woods Villa Stays",
    description: "Welcome to Green Woods.",
    images: ["/green-woods-share.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BackButtonHandler />
        <AuthProvider>
          <SearchProvider>
            {children}
          </SearchProvider>
        </AuthProvider>
      </body>
    </html>
  );
}