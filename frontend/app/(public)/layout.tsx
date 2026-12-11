import type { ReactNode } from "react";
import { PublicNavigation } from "@/components/layout/PublicNavigation";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicNavigation />
      <main>{children}</main>
    </>
  );
}
