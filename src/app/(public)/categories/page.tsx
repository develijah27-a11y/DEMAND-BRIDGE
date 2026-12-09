import Link from "next/link";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent } from "@/components/ui/Card";

export default async function CategoriesPage() {
  const categories = await getPublicCategories();

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Supported Categories
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--text-secondary)]">
        Select a category to see how requests are matched or submit your requirement directly.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.length === 0 ? (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-8 text-center text-sm text-[var(--text-secondary)]">
              Categories will appear here once Supabase migrations are applied.
            </CardContent>
          </Card>
        ) : (
          categories.map((cat) => (
            <Link key={cat.id} href={`/categories/${cat.slug}`}>
              <Card className="h-full transition-colors hover:border-emerald-700/50">
                <CardContent className="p-5">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{cat.name}</h2>
                  {cat.description ? (
                    <p className="mt-2 text-sm text-[var(--text-secondary)]">{cat.description}</p>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
