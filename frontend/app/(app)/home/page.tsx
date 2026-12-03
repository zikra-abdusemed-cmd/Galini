import { Card } from "@/components/ui/Card";
import { PageHeader, PrivacyNotice } from "@/components/ui/Feedback";
import Link from "next/link";

const modules = [
  {
    href: "/assistant",
    title: "Get guidance",
    body: "Describe a situation or choose a scenario. Responses come from a reviewed knowledge set.",
  },
  {
    href: "/evidence",
    title: "Evidence Vault",
    body: "Keep an inventory of files and notes. Each upload is hashed with SHA-256 so you can check integrity later.",
  },
  {
    href: "/support",
    title: "Find support",
    body: "Browse demonstration listings for legal, counseling, and protection options. Nothing is sent unless you ask.",
  },
  {
    href: "/safety-plan",
    title: "Safety plan",
    body: "A checklist you can complete, skip, or mark not applicable. You do not have to finish every step.",
  },
];

export default function HomePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Welcome"
        title="You can choose what feels safe for you."
        description="Galini is a private workspace for digital abuse situations. It does not replace emergency services, lawyers, or counselors, and it never requires you to report or confront anyone."
      />
      <div className="mb-8">
        <PrivacyNotice>
          Session cookies stay on this device. Evidence files are encrypted at rest. Leave page
          (header) and session lock hide this screen; they do not erase traces. Shift+Escape also
          leaves the page.
        </PrivacyNotice>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {modules.map((item) => (
          <Link key={item.href} href={item.href} className="block">
            <Card className="h-full transition-colors duration-200 hover:border-pink-200 hover:bg-pink-50">
              <h2 className="font-display text-2xl">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </Card>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        Need privacy controls? Open{" "}
        <Link href="/privacy" className="text-pink-600">
          Privacy & Security
        </Link>
        .
      </p>
    </div>
  );
}
