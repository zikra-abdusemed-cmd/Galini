import type { Metadata } from "next";
import { Landing } from "./Landing";

export const metadata: Metadata = {
  title: "Galini",
  description: "Guidance, safety tools and support information for people experiencing gender-based violence.",
};

export default function LandingAliasPage() {
  return <Landing />;
}
