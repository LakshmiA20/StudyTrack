import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "StudyTrack — Study with clarity",
    template: "%s · StudyTrack"
  },
  description: "Plan study work, track real focus time, and understand your study rhythm.",
  applicationName: "StudyTrack",
  referrer: "origin-when-cross-origin"
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#F5F0E8",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

