import { getSiteSettingsData } from "@/lib/site-data";
import { NextRequest } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_MESSAGE_CHARS,
  sanitizeText,
  normalizeHistory,
} from "@/lib/assistant/types";
import {
  buildNewsContext,
  pickSuggestions,
  createSystemPrompt,
} from "@/lib/assistant/context";
import {
  buildFallbackReply,
  jsonError,
  removeRawUrls,
} from "@/lib/assistant/fallback";
import { requestAnthropicReply, requestOpenAIReply } from "@/lib/assistant/llm";

export const runtime = "nodejs";

const assistantSchema = z.object({
  message: z.string().min(1).max(MAX_MESSAGE_CHARS),
  history: z.array(z.any()).optional().default([]),
});

export async function POST(req: NextRequest) {
  try {
    const { isRateLimited } = checkRateLimit(req, 10, "assistant");
    if (isRateLimited) {
      return jsonError("Too many requests", 429);
    }

    const body = await req.json().catch(() => ({}));
    const parsed = assistantSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError("Please enter a valid message.", 400);
    }

    const message = sanitizeText(parsed.data.message, MAX_MESSAGE_CHARS);
    const history = normalizeHistory(parsed.data.history);

    const [context, siteData] = await Promise.all([buildNewsContext(), getSiteSettingsData()]);
    const suggestions = pickSuggestions(message, context);

    const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
    const openAIApiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const systemPrompt = createSystemPrompt(context, siteData);

    if (anthropicApiKey) {
      try {
        const reply = await requestAnthropicReply({ apiKey: anthropicApiKey, systemPrompt, history, message });
        return Response.json({ reply: removeRawUrls(reply), articles: suggestions, source: "anthropic" });
      } catch {
        if (!openAIApiKey) return Response.json(buildFallbackReply(message, suggestions, context.categoryList));
      }
    }

    if (!openAIApiKey) {
      return Response.json(buildFallbackReply(message, suggestions, context.categoryList, "no-context"));
    }

    try {
      const reply = await requestOpenAIReply({ apiKey: openAIApiKey, model, systemPrompt, history, message });
      return Response.json({ reply: removeRawUrls(reply), articles: suggestions, source: "openai" });
    } catch {
      return Response.json(buildFallbackReply(message, suggestions, context.categoryList));
    }
  } catch {
    return jsonError("Unable to process assistant request right now.", 500);
  }
}
