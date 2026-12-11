import { LandingFrame } from "../landing/LandingFrame";
import ProductShowcase from "../landing/showcase/ProductShowcase";

export default function DemoPage() {
  return <LandingFrame active="/demo"><ProductShowcase /></LandingFrame>;
}
