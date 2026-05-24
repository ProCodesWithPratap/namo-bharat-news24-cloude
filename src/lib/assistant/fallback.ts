import { SITE_URL } from "@/lib/utils";
import { ArticleHint, CategoryHint, AssistantIntent } from "./types";
import { pickCategoryLinks, detectIntent } from "./context";

export function buildFallbackReply(
  query: string,
  suggestions: ArticleHint[],
  categories: CategoryHint[],
  reason: "no-context" | "ai-unavailable" = "ai-unavailable",
) {
  const intent = detectIntent(query);
  const categoryLinks = pickCategoryLinks(intent, categories).map((cat) => ({
    id: `category-${cat.slug}`,
    title: `${cat.name} सेक्शन`,
    category: "Section",
    url: cat.url,
    slug: cat.slug,
    excerpt: "इस सेक्शन में ताज़ा अपडेट पढ़ें।",
    publishDate: "",
    isBreaking: false,
    isFeatured: false,
  })) as ArticleHint[];

  if (!suggestions.length) {
    return {
      reply: "अभी लाइव कंटेंट सीमित है, लेकिन नीचे आपके लिए कुछ काम की रीडिंग्स हैं।",
      articles:
        categoryLinks.length > 0
          ? categoryLinks
          : [
              {
                id: "category-national",
                title: "राष्ट्रीय सेक्शन",
                category: "Section",
                url: `${SITE_URL}/national`,
                slug: "national",
                excerpt: "देशभर की अहम खबरें पढ़ें।",
                publishDate: "",
                isBreaking: false,
                isFeatured: false,
              },
              {
                id: "category-live",
                title: "लाइव अपडेट",
                category: "Section",
                url: `${SITE_URL}/live`,
                slug: "live",
                excerpt: "तेज़ अपडेट और ब्रेकिंग फीड देखें।",
                publishDate: "",
                isBreaking: false,
                isFeatured: false,
              },
            ],
      source: reason === "no-context" ? "fallback-no-context" : "safe-fallback",
    };
  }

  return {
    reply:
      reason === "no-context"
        ? "इस समय कंटेंट सीमित है—नीचे उपलब्ध सबसे उपयोगी खबरें दी गई हैं।"
        : "AI अभी थोड़ा धीमा है—नीचे ताज़ा उपयोगी खबरें तुरंत पढ़ें।",
    articles: suggestions,
    source: "safe-fallback",
  };
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function removeRawUrls(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
