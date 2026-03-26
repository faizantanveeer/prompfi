import axios from "axios";
import { z } from "zod";

import {
  startSessionResponseSchema,
  type StartSessionResponse
} from "@/types";

const sessionSnapshotSchema = z.object({
  session_id: z.string().uuid(),
  original_prompt: z.string(),
  status: z.enum(["questioning", "finalizing", "done"]),
  messages: z.array(
    z.object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string(),
      kind: z.enum(["prompt", "question", "answer", "final_prompt"]).nullable()
    })
  ),
  created_at: z.string(),
  updated_at: z.string(),
  expires_at: z.string(),
  final_prompt: z.string().nullable()
});

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  headers: {
    "Content-Type": "application/json"
  }
});

export async function createSession(prompt: string): Promise<StartSessionResponse> {
  const response = await api.post("/session/start", { prompt });
  return startSessionResponseSchema.parse(response.data);
}

export async function getSessionState(sessionId: string) {
  const response = await api.get(`/session/${sessionId}`);
  return sessionSnapshotSchema.parse(response.data);
}
