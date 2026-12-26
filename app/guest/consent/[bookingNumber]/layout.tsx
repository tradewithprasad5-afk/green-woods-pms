import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://green-woods-pms-rvms.vercel.app"),
  title: "Green Woods | Guest Consent",
  description: "Green Woods Villa Booking & Guest Consent Form",
  openGraph: {
    title: "Green Woods",
    description: "Guest booking and consent form for Green Wood Villa, Mountain Villa and Infinity Villa.",
    type: "website",
    siteName: "Green Woods",
  },
  twitter: {
    card: "summary",
    title: "Green Woods",
    description: "Green Woods Villa Booking & Guest Consent Form",
  },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
