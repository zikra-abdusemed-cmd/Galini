import Link from "next/link";
import type { ReactNode } from "react";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { PageHeader } from "@/components/ui/Feedback";

export function AuthLayout({ title, description, children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-gutter py-6 sm:px-6 sm:py-12">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <Link href="/" className="border-l-2 border-brand pl-2 text-2xl font-semibold tracking-tight text-brand">Galini</Link>
        <QuickExitButton />
      </header>
      <div className="rounded-card border border-line bg-surface p-4 sm:p-6">
        <PageHeader title={title} description={description} />
        {children}
      </div>
    </main>
  );
}
