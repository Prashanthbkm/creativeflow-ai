import type { AgentResult } from "./agent-client";
import type { MediaArtifact } from "@/components/media/MediaCard";
export type ChatMessage = {
  id: string; role: "user" | "assistant"; content: string; artifacts?: MediaArtifact[];
  isError?: boolean; referenceName?: string; beforeUrl?:string; model?: string; duration?: number;
};
export type Conversation = {
  id: string; title: string; messages: ChatMessage[];
  conversationId?: string; mode: "demo" | "live" | "unknown";
  responseId?: string; responseMessageId?: string; agent?: AgentResult;
  createdAt: string; updatedAt: string;
};
const STORAGE_KEY = "creativeflow-conversations-v1";
export function loadConversations(): Conversation[] {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(items)) return [];
    return items.filter(item => item && typeof item.id === "string" && typeof item.title === "string" && Array.isArray(item.messages))
      .map(item => item.mode === "demo" ? {...item, conversationId: undefined, responseId: undefined, agent: undefined} : item);
  } catch { return []; }
}
export function saveConversations(conversations: Conversation[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); return true; }
  catch { return false; }
}
export function createConversation(): Conversation {
  const now = new Date().toISOString();
  return {id: crypto.randomUUID(), title: "New conversation", messages: [], mode: "unknown", createdAt: now, updatedAt: now};
}
export function generateTitle(prompt: string) { return prompt.trim().replace(/\s+/g, " ").slice(0, 55); }
