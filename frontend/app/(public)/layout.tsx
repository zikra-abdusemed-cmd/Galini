import type { ReactNode } from "react";
import { PublicNavigation } from "@/components/layout/PublicNavigation";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="galini-product min-h-dvh">
      <PublicNavigation />
      <main>{children}</main>
    </div>
  );
}
