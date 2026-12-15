import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategoryBySlug, getSubcategories } from "@/modules/categories/queries";
import { Card, CardContent } from "@/components/ui/Card";

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const subcategories = await getSubcategories(category.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        {category.name}
      </h1>
      {category.description ? (
        <p className="mt-3 text-base text-[var(--text-secondary)]">{category.description}</p>
      ) : null}

      <div className="mt-6">
        <Link
          href={`/app/customer/requests/new?category=${category.slug}`}
          className="inline-flex h-10 items-center rounded-lg bg-[#DC2626] px-5 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
        >
          Request in {category.name}
        </Link>
      </div>

      {subcategories.length > 0 ? (
        <div className="mt-10">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Subcategories</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {subcategories.map((sub) => (
              <Card key={sub.id}>
                <CardContent className="p-4">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{sub.name}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
