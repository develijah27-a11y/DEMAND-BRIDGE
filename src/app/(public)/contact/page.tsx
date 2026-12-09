import { Card, CardContent } from "@/components/ui/Card";

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Contact DemandBridge
      </h1>
      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        Reach out for merchant verification support, billing enquiries, or partnership discussions
        in Uganda.
      </p>
      <Card className="mt-8">
        <CardContent className="space-y-3 p-6 text-sm text-[var(--text-secondary)]">
          <p><strong className="text-[var(--text-primary)]">Operations:</strong> Kampala, Uganda</p>
          <p><strong className="text-[var(--text-primary)]">Support Email:</strong> support@demandbridge.ug</p>
          <p><strong className="text-[var(--text-primary)]">Business Hours:</strong> Monday – Saturday, 8:00 AM – 6:00 PM EAT</p>
        </CardContent>
      </Card>
    </div>
  );
}
