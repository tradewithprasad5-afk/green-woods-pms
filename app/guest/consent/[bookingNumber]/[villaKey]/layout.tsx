import type { Metadata } from "next";

const villaNames: Record<string, string> = {
  "mountain-villa": "Mountain Villa",
  "infinity-villa": "Infinity Villa",
  "green-wood-villa": "Green Wood Villa",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ villaKey: string }>;
}): Promise<Metadata> {
  const { villaKey } = await params;
  const keys = villaKey.split("-and-").filter((key) => villaNames[key]);
  const names = keys.map((key) => villaNames[key]);
  const images = keys.map((key) => ({
    url: `/villas/${key}.webp`,
    width: 160,
    height: 110,
    alt: `${villaNames[key]} at Green Woods`,
  }));

  return {
    title: names.length ? `Green Woods | ${names.join(" + ")}` : "Green Woods | Guest Consent",
    description: names.length
      ? `Guest consent and booking details for ${names.join(", ")} at Green Woods.`
      : "Green Woods villa booking and guest consent form.",
    openGraph: {
      title: names.length ? `Green Woods | ${names.join(" + ")}` : "Green Woods",
      description: names.length
        ? `Guest consent and booking details for ${names.join(", ")} at Green Woods.`
        : "Green Woods villa booking and guest consent form.",
      type: "website",
      siteName: "Green Woods",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: names.length ? `Green Woods | ${names.join(" + ")}` : "Green Woods",
      description: names.length
        ? `Guest consent for ${names.join(", ")} at Green Woods.`
        : "Green Woods villa booking and guest consent form.",
      images: images.map((image) => image.url),
    },
  };
}

export default function VillaConsentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
