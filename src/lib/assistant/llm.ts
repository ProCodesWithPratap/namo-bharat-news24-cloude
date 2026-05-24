import { ChatHistoryItem } from "./types";

export function extractResponseText(payload: any): string {
  return payload?.choices?.[0]?.message?.content?.trim?.() || "";
}

export function extractAnthropicText(payload: any): string {
  if (!Array.isArray(payload?.content)) return "";
  return payload.content.find((item: any) => item?.type === "text")?.text?.trim?.() || "";
}

export async function requestAnthropicReply({
  apiKey,
  systemPrompt,
  history,
  message,
}: {
  apiKey: string;
  systemPrompt: string;
  history: ChatHistoryItem[];
  message: string;
}) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 500,
      system: systemPrompt,
      messages: [...history, { role: "user", content: message }],
    }),
  });

  if (!response.ok) throw new Error("anthropic-unavailable");
  const payload = await response.json();
  const reply = extractAnthropicText(payload);
  if (!reply) throw new Error("empty-anthropic-reply");
  return reply;
}

export async function requestOpenAIReply({
  apiKey,
  model,
  systemPrompt,
  history,
  message,
}: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  history: ChatHistoryItem[];
  message: string;
}) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: message },
  ];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      max_tokens: 450,
    }),
  });

  if (!response.ok) throw new Error("openai-unavailable");
  const payload = await response.json();
  const reply = extractResponseText(payload);
  if (!reply) throw new Error("empty-openai-reply");
  return reply;
}
