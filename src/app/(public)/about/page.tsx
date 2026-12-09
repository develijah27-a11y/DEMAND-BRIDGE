export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        About DemandBridge
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        <p>
          DemandBridge is a Ugandan customer-acquisition and business matching platform built to
          solve a two-sided commercial bottleneck: buyers struggle to find reliable suppliers, while
          capable businesses struggle to acquire qualified customer enquiries consistently.
        </p>
        <p>
          Instead of operating as a passive classifieds board or directory, DemandBridge captures
          structured demand, verifies it, and matches each request to a focused set of 3–5
          eligible businesses—enabling faster quotations, transparent comparison, and measurable
          conversion.
        </p>
      </div>
    </div>
  );
}
