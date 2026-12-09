import Link from "next/link";
import { Card, CardContent } from "@/components/ui/Card";

export default function ForBusinessesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Find customers who are already looking for what you offer.
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--text-secondary)]">
        DemandBridge delivers verified, structured customer demand directly to your opportunity
        inbox—filtered by your categories, capabilities, and service districts in Uganda.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {[
          {
            title: "Qualified Demand Only",
            body: "Every request includes specifications, location, and verified customer contact—never spam or unverified tyre-kickers.",
          },
          {
            title: "Limited Competition",
            body: "Requests are routed to 3–5 eligible businesses instead of being broadcast to hundreds of competitors.",
          },
          {
            title: "Transparent Billing",
            body: "No charge for duplicate or invalid leads. Start free and scale with predictable pay-per-lead or Growth plan pricing.",
          },
        ].map((item) => (
          <Card key={item.title}>
            <CardContent className="p-6">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{item.title}</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">{item.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/register?role=merchant"
          className="rounded-md bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-600"
        >
          Register Your Business
        </Link>
        <Link
          href="/pricing"
          className="rounded-md border border-[var(--border-subtle)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          View Pricing
        </Link>
      </div>
    </div>
  );
}
