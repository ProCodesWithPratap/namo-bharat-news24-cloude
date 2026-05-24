import { SITE_NAME, SITE_URL } from "@/lib/utils";
import { getSiteSettingsData } from "@/lib/site-data";
import {
  ArticleHint,
  CategoryHint,
  AssistantIntent,
  sanitizeText,
  ChatHistoryItem,
} from "./types";
import {
  getBreakingNews,
  getCategories,
  getFeaturedArticles,
  getLatestArticles,
} from "@/lib/api";

export async function buildNewsContext() {
  const [latest, featured, breaking, categories] = await Promise.all([
    getLatestArticles(10),
    getFeaturedArticles(6),
    getBreakingNews(5),
    getCategories({ showInNav: true, limit: 24 }),
  ]);

  const mapArticle = (article: any): ArticleHint => ({
    id: article.id,
    title: article.headlineHindi || article.headline || "Untitled",
    category: article.category?.name || article.category?.nameEn || "General",
    slug: article.slug,
    url: `${SITE_URL}/article/${article.slug}`,
    excerpt: sanitizeText(article.excerpt || article.summary || "", 220),
    publishDate: article.publishDate || article.updatedAt || article.createdAt || "",
    isBreaking: !!article.breakingNews,
    isFeatured: !!article.featured,
  });

  const latestArticles = (latest.docs || []).slice(0, 8).map(mapArticle);
  const featuredArticles = (featured.docs || []).slice(0, 4).map(mapArticle);
  const breakingArticles = (breaking.docs || []).slice(0, 4).map(mapArticle);

  const categoryList = (categories.docs || []).slice(0, 16).map((cat: any) => ({
    name: cat.name || cat.title || cat.slug,
    slug: cat.slug,
    url: `${SITE_URL}/${cat.slug}`,
  })) as CategoryHint[];

  return {
    latestArticles,
    featuredArticles,
    breakingArticles,
    categoryList,
  };
}

export function detectIntent(query: string): AssistantIntent {
  const q = query.toLowerCase().trim();

  if (/(latest|लेटेस्ट|ताज़ा|ताजा|अभी|today|आज|breaking|headlines)/i.test(q)) return "latest";
  if (/(national|राष्ट्र|देश|india|भारत|राजनीति)/i.test(q)) return "national";
  if (/(trending|trend|viral|लोकप्रिय|ट्रेंडिंग|most read)/i.test(q)) return "trending";
  if (/(contact|संपर्क|email|फोन|address|ऑफिस)/i.test(q)) return "contact";
  if (/(आज की खबर|आज क्या|today news|aaj ki khabar)/i.test(q)) return "today";

  return "general";
}

export function pickArticlesByIntent(
  intent: AssistantIntent,
  context: Awaited<ReturnType<typeof buildNewsContext>>,
): ArticleHint[] {
  const combined = [...context.breakingArticles, ...context.featuredArticles, ...context.latestArticles];
  if (intent === "trending") return [...context.breakingArticles, ...context.featuredArticles].slice(0, 6);
  if (intent === "latest" || intent === "today") return context.latestArticles.slice(0, 6);
  if (intent === "national") {
    const national = combined.filter((article) => /national|देश|भारत|india|राष्ट्र/i.test(article.category));
    return national.slice(0, 6);
  }
  return combined.slice(0, 6);
}

export function dedupeArticles(items: ArticleHint[]): ArticleHint[] {
  const unique = new Map<string, ArticleHint>();
  for (const item of items) {
    if (!item?.id || unique.has(item.id)) continue;
    unique.set(item.id, item);
  }
  return [...unique.values()];
}

export function pickSuggestions(query: string, context: Awaited<ReturnType<typeof buildNewsContext>>): ArticleHint[] {
  const intent = detectIntent(query);
  const q = query.toLowerCase();
  const leadHomepageStory = context.featuredArticles[0] || context.breakingArticles[0];

  if (intent === "latest" || intent === "today") {
    return dedupeArticles([
      ...(leadHomepageStory ? [leadHomepageStory] : []),
      ...context.latestArticles,
      ...context.breakingArticles,
      ...context.featuredArticles,
    ]).slice(0, 6);
  }

  const combined = dedupeArticles([...pickArticlesByIntent(intent, context), ...context.latestArticles]);

  const keywordMatched = combined.filter((article) => {
    const hay = `${article.title} ${article.category} ${article.excerpt}`.toLowerCase();
    return q.split(" ").some((token) => token.length > 2 && hay.includes(token));
  });

  return dedupeArticles([...keywordMatched, ...combined]).slice(0, 4);
}

export function pickCategoryLinks(intent: AssistantIntent, categories: CategoryHint[]) {
  if (intent === "national") {
    return categories.filter((cat) => /national|देश|भारत|india|राष्ट्र/i.test(`${cat.name} ${cat.slug}`)).slice(0, 3);
  }

  if (intent === "trending") {
    return categories.filter((cat) => /video|live|sports|मनोरंजन|tech|web-stories/i.test(`${cat.name} ${cat.slug}`)).slice(0, 3);
  }

  return categories.slice(0, 3);
}

export function createSystemPrompt(context: Awaited<ReturnType<typeof buildNewsContext>>, siteData: Awaited<ReturnType<typeof getSiteSettingsData>>) {
  const { newsroomMeta, socialLinks } = siteData;
  return `You are AI News Desk assistant for ${SITE_NAME}, a Hindi-first news website.

Rules:
- Be concise, accurate, and newsroom-style.
- Prefer answers from provided site context.
- When recommending stories, always reference real article titles from context and include direct clickable links.
- If user asks for latest/trending/national/today, prioritize those matching buckets from context.
- Avoid generic filler. If you cannot answer exactly, provide the best available article recommendations from context.
- If information is missing in the provided context, clearly say the site data available right now does not contain it.
- Never claim access to unpublished, internal, private, or future data.
- Do not fabricate facts.
- Hindi first, but support bilingual responses if user writes in English.
- When relevant, suggest categories or article links from the context.

Site facts:
- Contact email: ${newsroomMeta.contactEmail}
- Editorial email: ${newsroomMeta.editorialEmail}
- Phone: ${newsroomMeta.phone}
- Address: ${newsroomMeta.address}
- Contact page: ${SITE_URL}/contact
- Social links: ${JSON.stringify(socialLinks)}

Content context JSON:
${JSON.stringify(context)}`;
}
