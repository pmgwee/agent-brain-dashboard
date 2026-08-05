import { Shell } from "@/components/layout/shell";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";

/**
 * Route loading skeleton — mirrors the dashboard layout so the load is calm
 * and structurally matched (spec §5.2: never a lone spinner for structured
 * layouts).
 */
export default function Loading() {
  return (
    <Shell>
      <div className="space-y-6">
        <PageHeader
          title="Brain dashboard"
          description="Health, storage, providers, and delivery monitoring for the secondary brain."
        />

        <Surface variant="elevated" className="flex items-center justify-between p-4">
          <Skeleton className="h-8 w-36 rounded-full" />
          <Skeleton className="h-8 w-44" />
        </Surface>

        <Surface variant="elevated" className="p-5">
          <SectionHeader title="Service health" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        </Surface>

        <Surface variant="elevated" className="p-5">
          <SectionHeader title="Storage" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="mt-6 h-[220px] w-full rounded-xl" />
        </Surface>

        <div>
          <SectionHeader title="Projects" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </Shell>
  );
}
