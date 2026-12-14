import { z } from "zod";

export const SAFETY = "safety";
export const reportReason = z.enum(["Spam", "Harassment", "Other"]);
export const safetyIntent = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({
    action: z.literal("report"),
    ref: z.uuid(),
    reason: reportReason,
  }),
  z.strictObject({ action: z.literal("mute"), ref: z.uuid() }),
  z.strictObject({ action: z.literal("unmute"), ref: z.uuid() }),
  z.strictObject({ action: z.literal("appeal"), id: z.uuid() }),
]);
const sender = { name: z.string().min(1).max(32), ref: z.uuid() };
export const safetyReply = z.strictObject({
  message: z.string().max(120),
  recent: z
    .array(
      z.strictObject({
        ...sender,
        channel: z.enum(["signal", "local", "party"]),
        sample: z.string().max(48),
        reported: z.boolean(),
        muted: z.boolean(),
      })
    )
    .max(12),
  mutes: z.array(z.strictObject(sender)).max(32),
  receipts: z
    .array(z.strictObject({ id: z.uuid(), closed: z.boolean() }))
    .max(12),
  decisions: z
    .array(
      z.strictObject({
        id: z.uuid(),
        status: z.enum([
          "Restricted",
          "Appealed",
          "Upheld",
          "Restored",
          "Expired",
        ]),
      })
    )
    .max(128),
});
export type SafetyIntent = z.infer<typeof safetyIntent>;
export type SafetyReply = z.infer<typeof safetyReply>;
