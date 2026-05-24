import { NextRequest, NextResponse } from "next/server";
import { LRUCache } from "lru-cache";

const rateLimit = new LRUCache({
  max: 500,
  ttl: 60 * 1000, // 1 minute
});

export function checkRateLimit(req: NextRequest, limit: number = 10, token: string = "ip") {
  const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";
  const key = `${token}:${ip}`;

  const tokenCount = (rateLimit.get(key) as number[]) || [0];
  if (tokenCount[0] === 0) {
    rateLimit.set(key, [1]);
  } else {
    tokenCount[0] += 1;
    rateLimit.set(key, tokenCount);
  }

  const currentUsage = tokenCount[0];
  const isRateLimited = currentUsage > limit;

  return { isRateLimited };
}
