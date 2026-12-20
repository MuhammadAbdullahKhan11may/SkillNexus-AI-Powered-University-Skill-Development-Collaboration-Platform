import { z } from 'zod';

/** Output the AI must produce. Same shape the backend persists (see GeneratedRoadmapDto). */
export const AiResourceSchema = z.object({
  title: z.string().trim().min(1).max(120),
  url: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//i.test(u), 'URL must be http(s)'),
});

export const AiStepSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  duration: z.string().trim().min(1).max(40),
  resources: z.array(AiResourceSchema).max(3),
});

export const MAX_AI_STEPS = 8;

export const AiRoadmapSchema = z.object({
  steps: z.array(AiStepSchema).min(1).max(MAX_AI_STEPS),
});

export type AiRoadmap = z.infer<typeof AiRoadmapSchema>;

/** One row of the gap analysis, as sent to the AI (skill names and levels only). */
export interface AiGapItem {
  name: string;
  current: number; // 0 = missing
  target: number; // 1-5
  status: 'matched' | 'below' | 'missing';
}
