import { Card, CardContent } from "@/components/ui/Card";

const FAQS = [
  {
    q: "Is DemandBridge free for customers?",
    a: "Yes. Customers submit purchase, service, and procurement requests and compare quotations at no cost.",
  },
  {
    q: "Who sees my phone number or email?",
    a: "Your personal contact details are never broadcast publicly. They are only shared with matched businesses under your explicit consent and selection.",
  },
  {
    q: "How many businesses receive my request?",
    a: "Typically 3 to 5 eligible, verified businesses matched by category, capability, and service location.",
  },
  {
    q: "How do businesses pay for leads?",
    a: "Businesses start on the Free plan (pay-per-qualified-lead, UGX 2,000–5,000) or subscribe to the Growth plan (UGX 30,000/month). Duplicate or invalid leads are never billed.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Frequently Asked Questions
      </h1>
      <div className="mt-8 space-y-4">
        {FAQS.map((item) => (
          <Card key={item.q}>
            <CardContent className="p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{item.q}</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">{item.a}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
