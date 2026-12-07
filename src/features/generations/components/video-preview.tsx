"use client"

import type { CSSProperties, RefObject } from "react"
import { Check, Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"
import type { FileUploadStatus } from "@/features/face/hooks"
import ChangeFileButton from "@/features/generations/components/change-file-button"
import { useFileStore } from "@/features/generations/hooks/use-video-generation-store"
import type { VideoTimeline } from "@/features/generations/hooks/use-video-timeline"

type VideoPreviewProps = {
  status: FileUploadStatus
  progress: number
  statusText: string
  videoRef: RefObject<HTMLVideoElement | null>
  timeline: VideoTimeline
}

/** Mirrors the image upload preview: file bar, progress bar, border and pill. */
export function VideoPreview({
  status,
  progress,
  statusText,
  videoRef,
  timeline,
}: VideoPreviewProps) {
  const file = useFileStore((state) => state.file)
  const previewUrl = useFileStore((state) => state.previewUrl)

  const uploading = status === "presigning" || status === "uploading"
  const showUploadUi = uploading || status === "success"

  const loadingText =
    status === "presigning"
      ? "Preparing upload…"
      : status === "uploading"
        ? `Uploading · ${progress}%`
        : "Upload complete"

  const borderStyle: CSSProperties = {
    padding: 3,
    WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
    WebkitMaskComposite: "xor",
    mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
    maskComposite: "exclude",
    background: uploading
      ? `conic-gradient(var(--primary) ${progress * 3.6}deg, transparent 0deg)`
      : "conic-gradient(from var(--border-angle), transparent 0deg 200deg, var(--primary) 360deg)",
  }

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 transition-all duration-700 ease-out md:p-8">
      {previewUrl && (
        <div className="relative inline-block max-h-full max-w-full">
          <video
            ref={videoRef}
            src={previewUrl}
            playsInline
            onClick={timeline.togglePlay}
            onLoadedMetadata={timeline.handleLoadedMetadata}
            onTimeUpdate={timeline.handleTimeUpdate}
            onPlay={timeline.handlePlay}
            onPause={timeline.handlePause}
            onSeeked={timeline.handleTimeUpdate}
            onEnded={timeline.handleEnded}
            className="max-h-full aspect-video max-w-full cursor-pointer rounded-xl"
          />

          {/* Border stays visible for the whole upload, fades once dispatched. */}
          <div
            className={cn(
              "pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-500",
              showUploadUi ? "opacity-100" : "opacity-0",
              status === "success" && "animate-[border-spin_1.8s_linear_infinite]",
            )}
            style={borderStyle}
          />

          {/* Status pill sits on the video so it never shifts layout. */}
          <div
            className={cn(
              "absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full border border-white/10 bg-black/85 px-4 py-2 text-xs text-zinc-200 shadow-xl backdrop-blur transition-opacity duration-500",
              showUploadUi ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            {status === "success" ? (
              <Check className="size-3.5 shrink-0 text-primary" />
            ) : (
              <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
            )}
            <span>{loadingText}</span>
            {uploading && <span className="tabular-nums text-primary">{progress}%</span>}
          </div>
        </div>
      )}

      {/* File bar */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-3 transition-opacity duration-500 md:p-4",
          showUploadUi ? "opacity-100" : "pointer-events-none opacity-0",
          uploading && "pointer-events-none",
        )}
      >
        <div className="min-w-0 pt-1">
          <p className="truncate text-sm font-medium text-white">{file?.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-zinc-400">
            {uploading && <Loader2 className="size-3 shrink-0 animate-spin" />}
            {status === "success" && <Check className="size-3 shrink-0 text-primary" />}
            {statusText}
          </p>
        </div>
        <ChangeFileButton />
      </div>

      {/* Progress bar — visible during upload (the image flow behaves the same). */}
      {showUploadUi && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={status === "presigning" ? undefined : progress}
          className="absolute inset-x-0 top-0 z-20 h-1 bg-white/10"
        >
          <div
            className={cn(
              "h-full bg-primary transition-[width]",
              status === "presigning" && "w-1/4 animate-pulse",
            )}
            style={status === "presigning" ? undefined : { width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  )
}
