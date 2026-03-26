import { z } from "zod";

export const appStatusSchema = z.enum([
  "idle",
  "questioning",
  "streaming",
  "finalizing",
  "done"
]);

export const backendStatusSchema = z.enum(["questioning", "finalizing", "done"]);

export const messageKindSchema = z.enum([
  "prompt",
  "question",
  "answer",
  "final_prompt"
]);

export const messageSchema = z.object({
  id: z.string(),
  role: z.enum(["ai", "user"]),
  content: z.string(),
  kind: messageKindSchema.optional(),
  streaming: z.boolean().optional()
});

export const startSessionResponseSchema = z.object({
  session_id: z.string().uuid(),
  status: backendStatusSchema
});

export const socketFrameSchema = z.object({
  type: z.enum(["question", "final_prompt", "status", "error"]),
  content: z.string(),
  done: z.boolean()
});

export type AppStatus = z.infer<typeof appStatusSchema>;
export type BackendStatus = z.infer<typeof backendStatusSchema>;
export type Message = z.infer<typeof messageSchema>;
export type MessageKind = z.infer<typeof messageKindSchema>;
export type StartSessionResponse = z.infer<typeof startSessionResponseSchema>;
export type SocketFrame = z.infer<typeof socketFrameSchema>;
