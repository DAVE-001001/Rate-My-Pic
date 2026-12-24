import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rate My Pic | Rate Photos, Join Competitions & Share Your Score",
  description:
    "Upload your photos, receive ratings from people around the world, compete in photo competitions, and share your results.",
  keywords: [
    "Rate My Pic",
    "photo rating",
    "rate my photo",
    "photo competition",
    "picture ratings",
    "photo feedback",
  ],
  verification: {
    google: "ugtKP7t6otO8ZgXmiJA-e1f_8sC0vEeLdUBCIWKPI7k",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
