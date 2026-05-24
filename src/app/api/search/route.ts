import { NextRequest } from "next/server";
import { searchArticles } from "@/lib/api";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";

const searchSchema = z.object({
  q: z.string().min(2).max(100),
});

export async function GET(request: NextRequest) {
  try {
    const { isRateLimited } = checkRateLimit(request, 20, "search");
    if (isRateLimited) {
      return Response.json({ error: "Too many requests" }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const qParam = searchParams.get("q") || "";

    const parsed = searchSchema.safeParse({ q: qParam });
    if (!parsed.success) {
       return Response.json({ docs: [] });
    }

    const q = parsed.data.q;

    if (q.length < 2) return Response.json({ docs: [] });

    const results = await searchArticles(q, 6, 1);
    const docs = (results.docs || []).map((item: any) => ({
      id: item.id,
      slug: item.slug,
      headline: item.headlineHindi || item.headline,
      category: item.category?.nameHindi || item.category?.name || "",
      categorySlug: item.category?.slug || "",
    }));

    return Response.json({ docs });
  } catch {
    return Response.json({ docs: [] });
  }
}
