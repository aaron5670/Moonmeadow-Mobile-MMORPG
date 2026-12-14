import { z } from "zod";

export const CHAT = "chat";
const line = {
  channel: z.enum(["local", "party"]),
  text: z
    .string()
    .max(160)
    .regex(/^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]+$/u)
    .trim()
    .min(1),
};
export const chatIntent = z.strictObject(line);
export const chatReply = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("enabled") }),
  z.strictObject({ kind: z.literal("error"), message: z.string().max(80) }),
  z.strictObject({
    kind: z.literal("line"),
    ...line,
    name: z.string().min(1).max(32),
    ref: z.uuid().optional(),
  }),
]);
export type ChatIntent = z.infer<typeof chatIntent>;
export type ChatReply = z.infer<typeof chatReply>;
