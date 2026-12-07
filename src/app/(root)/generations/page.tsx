import { Suspense } from "react"

import { SiteHeader } from "@/components/site-header"
import { Skeleton } from "@/components/ui/skeleton"
import { GenerationsList } from "@/features/generations/components/generations-list"

export default function GenerationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader title="Generations" />
      <div className="mx-auto w-full max-w-7xl px-4 py-6">
        {/* GenerationsList reads search params (nuqs) for the details dialog,
            so it must stream in after prerendering. */}
        <Suspense
          fallback={
            <div>
              <Skeleton className="mb-4 h-4 w-32" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-xl ring-1 ring-foreground/10"
                  >
                    <Skeleton className="aspect-square w-full rounded-none" />
                    <div className="space-y-2 p-3">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          }
        >
          <GenerationsList />
        </Suspense>
      </div>
    </div>
  )
}
