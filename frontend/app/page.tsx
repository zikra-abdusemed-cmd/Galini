import type { Metadata } from "next";
import { Landing } from "./landing/Landing";

export const metadata: Metadata = {
  title: "Galini",
  description: "Guidance, safety tools and support information for people experiencing gender-based violence.",
};

export default function LandingPage() {
  return <Landing />;
}
