import type { ReactNode } from "react";
import { PublicNavigation } from "./PublicNavigation";

export function AccountFrame({ children, navigation = true }: { children: ReactNode; navigation?: boolean }) {
  return (
    <div className="galini-product product-account">
      {navigation && <PublicNavigation />}
      <main className="product-frame">
        <div className="product-card product-account-panel">{children}</div>
      </main>
    </div>
  );
}
