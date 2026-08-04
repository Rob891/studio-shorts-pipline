import type { ReactNode } from "react";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";

type AppShellProps = {
  children: ReactNode;
  eyebrow: string;
  title: string;
};

export function AppShell({ children, eyebrow, title }: AppShellProps) {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="min-h-screen md:pl-64">
        <Header eyebrow={eyebrow} title={title} />
        <main>{children}</main>
      </div>
    </div>
  );
}
