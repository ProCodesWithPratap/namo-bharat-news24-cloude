import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";

const newsletterSchema = z.object({
  email: z.string().email().max(255),
  name: z.string().max(255).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const { isRateLimited } = checkRateLimit(request, 5, "newsletter");
    if (isRateLimited) {
      return NextResponse.json({ success: false, message: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = newsletterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ success: false, message: "Invalid email address" }, { status: 400 });
    }

    const { email, name } = parsed.data;

    const payload = await import("payload").then((m) => m.getPayload({ config: import("@/payload/payload.config").then((m) => m.default) }));

    try {
      await payload.create({
        collection: "subscribers",
        data: {
          email,
          name,
          status: "active",
        },
      });
    } catch (error: any) {
      if (error.data?.length > 0 && error.data[0].field === "email") {
        return NextResponse.json({ success: false, message: "Email already subscribed" }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ success: true, message: "Successfully subscribed to newsletter" });
  } catch (error) {
    console.error("[Newsletter API Error]", error);
    return NextResponse.json({ success: false, message: "Unable to process subscription" }, { status: 500 });
  }
}
