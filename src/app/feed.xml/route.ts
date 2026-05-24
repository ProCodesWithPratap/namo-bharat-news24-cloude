import { getLatestArticles } from "@/lib/api";
import { Feed } from "feed";
import { getSiteSettingsData } from "@/lib/site-data";

export async function GET() {
  try {
    const siteSettings = await getSiteSettingsData();
    const siteURL = process.env.NEXT_PUBLIC_SERVER_URL || "https://namobharatnews24.com";
    const siteName = siteSettings.newsroomMeta?.siteName || "Namo Bharat News 24";
    const siteDescription = siteSettings.newsroomMeta?.tagline || "Latest Hindi News";

    const feed = new Feed({
      title: siteName,
      description: siteDescription,
      id: siteURL,
      link: siteURL,
      language: "hi",
      image: `${siteURL}/og-image.jpg`,
      favicon: `${siteURL}/favicon.ico`,
      copyright: siteSettings.newsroomMeta?.copyright || `All rights reserved ${new Date().getFullYear()}, Namo Bharat News 24`,
      generator: "Feed for Next.js",
      feedLinks: {
        rss2: `${siteURL}/feed.xml`,
      },
      author: {
        name: siteName,
        email: siteSettings.newsroomMeta?.editorialEmail || "editorial@namobharatnews24.com",
        link: siteURL,
      },
    });

    if (process.env.NODE_ENV !== "production" || !process.env.DATABASE_URI) {
       return new Response(feed.rss2(), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
    }

    const articles = await getLatestArticles(20);

    articles.docs.forEach((article: any) => {
      feed.addItem({
        title: article.headlineHindi || article.headline || "",
        id: `${siteURL}/article/${article.slug}`,
        link: `${siteURL}/article/${article.slug}`,
        description: article.excerpt || "",
        content: article.excerpt || "",
        author: [
          {
            name: article.author?.name || "Editorial Team",
          },
        ],
        date: new Date(article.publishDate || article.createdAt),
        image: typeof article.heroImage === "string" ? article.heroImage : article.heroImage?.url || "",
      });
    });

    return new Response(feed.rss2(), {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("[RSS Feed Error]", error);
    return new Response("Error generating feed", { status: 500 });
  }
}
