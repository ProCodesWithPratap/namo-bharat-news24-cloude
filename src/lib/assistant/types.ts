export type ChatHistoryItem = {
  role: "user" | "assistant";
  content: string;
};

export type ArticleHint = {
  id: string;
  title: string;
  category: string;
  url: string;
  slug: string;
  excerpt: string;
  publishDate: string;
  isBreaking: boolean;
  isFeatured: boolean;
};

export type CategoryHint = {
  name: string;
  slug: string;
  url: string;
};

export type AssistantIntent = "latest" | "national" | "trending" | "contact" | "today" | "general";

export const MAX_MESSAGE_CHARS = 1200;
export const MAX_HISTORY_ITEMS = 6;
export const MAX_HISTORY_CHARS = 800;

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  const compact = value.replace(/\s+/g, " ").trim();
  return compact.slice(0, maxLen);
}

export function normalizeHistory(value: unknown): ChatHistoryItem[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const typed = item as { role?: string; content?: unknown };
      const role = typed.role === "assistant" ? "assistant" : "user";
      const content = sanitizeText(typed.content, MAX_HISTORY_CHARS);
      return content ? { role, content } : null;
    })
    .filter(Boolean)
    .slice(-MAX_HISTORY_ITEMS) as ChatHistoryItem[];
}
