import { BlurfieldError, type BlurMethod } from "@blurfield/js";
import { z } from "zod";
import { blurrfield } from "@/lib/blurrfiled-client";
import { blur_methods } from "@/lib/backend-client";
import { deleteObject } from "@/s3/delete-object";

import {
  blurVideoBaseSchema,
  createBlurVideoFunction,
} from "./blur-video-shared";

// 1. Event validation

export const TimestampRangeSchema = z.tuple([
  z.number().min(0),
  z.number().min(0),
]);

export const TimestampRangesSchema = z.array(TimestampRangeSchema);

export type TimestampRange = z.infer<typeof TimestampRangeSchema>;
export type TimestampRanges = z.infer<typeof TimestampRangesSchema>;

/** One timeline segment, carrying its own blur method. */
export const blurVideoLayerSchema = z
  .object({
    start: z.number().min(0),
    end: z.number().min(0),
    blur_method: z.enum(blur_methods),
  })
  .refine((layer) => layer.end > layer.start, {
    message: "A blur segment must end after it starts",
  });

export const blurVideoLayersSchema = z.array(blurVideoLayerSchema).min(1);

export const blurVideoTimestampSchema = blurVideoBaseSchema.extend({
  layers: blurVideoLayersSchema,
});

export type BlurVideoTimestampRequest = z.infer<
  typeof blurVideoTimestampSchema
>;

type BlurVideoLayer = z.infer<typeof blurVideoLayerSchema>;

/** Groups of ranges that share one blur method (one backend call per group). */
const groupByMethod = (layers: BlurVideoLayer[]) => {
  const groups: { blur_method: BlurMethod; ranges: [number, number][] }[] = [];
  for (const layer of layers) {
    let group = groups.find((item) => item.blur_method === layer.blur_method);
    if (!group) {
      group = { blur_method: layer.blur_method, ranges: [] };
      groups.push(group);
    }
    group.ranges.push([layer.start, layer.end]);
  }
  for (const group of groups) group.ranges.sort((a, b) => a[0] - b[0]);
  return groups;
};

/** Intermediate S3 keys chain groups in order; keep the video extension so the backend can infer the format. */
export const timestampPartKey = (outputKey: string, index: number) => {
  const dot = outputKey.lastIndexOf(".");
  if (dot === -1) return `${outputKey}.part-${index}`;
  return `${outputKey.slice(0, dot)}.part-${index}${outputKey.slice(dot)}`;
};

// 2. Function

export const blurVideoTimestamps = createBlurVideoFunction({
  id: "blur-video-timestamps",
  name: "Blur Video Timestamps",
  triggerEvent: "blur-video-timestamps",
  schema: blurVideoTimestampSchema,
  runBlur: async ({ input, job }) => {
    const groups = groupByMethod(input.layers);
    let videoKey = input.video_key;

    for (const [index, group] of groups.entries()) {
      const outputKey =
        index === groups.length - 1
          ? input.output_video_key
          : timestampPartKey(input.output_video_key, index);

      try {
        const result = input.face_key
          ? await blurrfield.blurVideoTimestampEveryoneFiltered({
              blur_method: group.blur_method,
              generation_id: job.id,
              output_key: outputKey,
              user_id: input.user_id,
              video_key: videoKey,
              face_key: input.face_key,
              timestamp_ranges: group.ranges,
            })
          : await blurrfield.blurVideoTimestampEveryone({
              blur_method: group.blur_method,
              generation_id: job.id,
              output_key: outputKey,
              user_id: input.user_id,
              video_key: videoKey,
              timestamp_ranges: group.ranges,
            });

        if (result.error) return { error: result.error };
      } catch (error) {
        if (error instanceof BlurfieldError) {
          console.error("[blur-video-timestamps] Blurfield rejected the request", {
            status: error.status,
            details: error.details,
            payload: {
              video_key: videoKey,
              output_key: outputKey,
              blur_method: group.blur_method,
              timestamp_ranges: group.ranges,
            },
          });
        }
        throw error;
      }
      // The next method group blurs the result of this one.
      videoKey = outputKey;
    }

    // Intermediate files are no longer needed once the last group has written
    // the final output. Best-effort: a cleanup failure must not fail the job.
    for (let index = 0; index < groups.length - 1; index++) {
      try {
        await deleteObject(timestampPartKey(input.output_video_key, index));
      } catch (error) {
        console.error(`[blur-video-timestamps] cleanup failed for part ${index}`, error);
      }
    }

    return {};
  },
});
