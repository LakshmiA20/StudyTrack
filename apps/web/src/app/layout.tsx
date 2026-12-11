import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyTrack",
  description: "Transparent study-time analytics"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

