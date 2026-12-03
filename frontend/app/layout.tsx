import type { Metadata } from "next";
import { Lora, Nunito_Sans } from "next/font/google";
import "@/styles/globals.css";

const display = Lora({
  subsets: ["latin"],
  variable: "--font-display",
  style: ["normal", "italic"],
});

const sans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Galini",
  description: "Protect. Preserve. Respond. Privacy-first digital protection.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${sans.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
