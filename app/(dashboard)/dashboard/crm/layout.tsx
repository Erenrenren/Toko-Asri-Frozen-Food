import type { ReactNode } from "react";

import { CrmNav } from "@/components/crm/crm-nav";

export default function CrmLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5">
      <CrmNav />
      {children}
    </div>
  );
}
