import Link from "next/link";
import { Card, CardContent } from "@/components/ui/Card";

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        How DemandBridge Works
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--text-secondary)]">
        DemandBridge reverses the traditional directory model: instead of buyers searching through
        dozens of unverified listings, verified businesses respond to your specific requirement.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">For Customers</h2>
            <ol className="list-inside list-decimal space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>Select Product, Service, or Procurement request type.</li>
              <li>Specify category, location in Uganda, quantity, budget, and timeline.</li>
              <li>Verify your contact details so merchants know the demand is genuine.</li>
              <li>Receive up to 5 structured quotations from matched businesses.</li>
              <li>Compare total cost, delivery timeline, and warranty—not just lowest price.</li>
              <li>Select a business and confirm the final transaction outcome.</li>
            </ol>
            <Link
              href="/app/customer/requests/new"
              className="inline-block rounded-lg bg-[#356AE6] px-4 py-2 text-sm font-medium text-white hover:bg-[#2656C9] dark:bg-[#4B7FF0]"
            >
              Submit a Request
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">For Businesses</h2>
            <ol className="list-inside list-decimal space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>Register your business and submit verification details.</li>
              <li>Configure your categories, capabilities, and Uganda service areas.</li>
              <li>Receive qualified opportunities matched to what you actually supply.</li>
              <li>Accept or decline opportunities and submit itemized quotations.</li>
              <li>Track your pipeline from New → Quoted → Won/Lost with full analytics.</li>
              <li>Only pay for genuine, qualified leads or upgrade to the Growth plan.</li>
            </ol>
            <Link
              href="/register?role=merchant"
              className="inline-block rounded-md border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Register a Business
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
