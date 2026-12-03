import { QuickExitButton } from "@/components/layout/QuickExit";
import Link from "next/link";

const modules = [
  {
    href: "/register",
    title: "Get guidance",
    body: "Scenario-based information from a reviewed knowledge set. Not legal advice.",
  },
  {
    href: "/register",
    title: "Evidence Vault",
    body: "Private inventory with SHA-256 hashing. A match means bytes match, nothing more.",
  },
  {
    href: "/register",
    title: "Find support",
    body: "Demonstration listings for legal, counseling, and protection options.",
  },
  {
    href: "/register",
    title: "Safety plan",
    body: "A checklist you can complete, skip, or mark not applicable.",
  },
  {
    href: "/register",
    title: "Privacy controls",
    body: "Leave this page, lock the session, or set a PIN. These hide the screen; they do not erase traces.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <p className="font-display text-2xl italic text-pink-600">Galini</p>
        <div className="flex items-center gap-3">
          <QuickExitButton />
          <Link href="/login" className="rounded-full px-4 py-2 text-sm text-muted hover:text-text">
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="text-sm tracking-[0.18em] uppercase text-pink-600">Protect. Preserve. Respond.</p>
            <h1 className="mt-4 max-w-xl font-display text-5xl font-medium leading-tight text-text">
              A calm place to understand what is happening and decide what to do next.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted">
              Galini helps women experiencing online abuse gather practical guidance, keep a private
              evidence inventory, find support options, and work through a safety plan at their own
              pace. You do not have to disclose an incident to look around after you create an
              account.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-11 items-center rounded-full bg-pink-600 px-6 text-sm font-medium text-white hover:bg-[#934863]"
              >
                Create a private account
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center rounded-full border border-pink-200 bg-pink-50 px-6 text-sm font-medium text-pink-600"
              >
                Sign in
              </Link>
            </div>
          </div>
          <aside className="rounded-[2rem] border border-beige-300 bg-beige-50 p-8">
            <h2 className="font-display text-2xl">What Galini is not</h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted">
              <li>Not an emergency service, law firm, therapist, or police agency.</li>
              <li>Guidance is general information, not legal advice.</li>
              <li>File hashing can show that bytes have not changed. It does not prove an incident in court.</li>
              <li>Leave page opens a neutral site. It does not erase history or hide network traces.</li>
            </ul>
          </aside>
        </div>
        <div className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="rounded-card border border-border bg-surface p-6 shadow-card transition-colors duration-200 hover:border-pink-200 hover:bg-pink-50"
            >
              <h2 className="font-display text-2xl">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
