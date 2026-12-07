import { Suspense } from "react"

import { SiteHeader } from "@/components/site-header"
import { Skeleton } from "@/components/ui/skeleton"
import { GenerationStatus } from "@/features/generations/components/generation-status"

type GenerationStatusPageProps = {
  params: Promise<{ id: string }>
}

/** Await route params inside a streamed child so the shell stays prerenderable. */
async function GenerationStatusContent({ params }: GenerationStatusPageProps) {
  const { id } = await params
  return <GenerationStatus id={id} />
}

export default function GenerationStatusPage({
  params,
}: GenerationStatusPageProps) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader title="Generation status" />
      <div className="mx-auto w-full max-w-2xl px-4 py-6">
        <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
          <GenerationStatusContent params={params} />
        </Suspense>
      </div>
    </div>
  )
}
