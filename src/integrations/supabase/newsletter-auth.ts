/** Bearer auth for the public newsletter subscribe API (Okavillage + trusted callers). */
export async function authenticateNewsletterSubscribeRequest(
  request: Request,
): Promise<Response | null> {
  const currentSecret = process.env['NEWSLETTER_SUBSCRIBE_SECRET'];
  if (!currentSecret) {
    return new Response("Server configuration error", { status: 500 });
  }

  const match = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "");
  const token = match?.[1];
  if (!token) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  const providedDigest = digest(token);
  const expectedDigest = digest(currentSecret);
  if (
    providedDigest.length !== expectedDigest.length ||
    !timingSafeEqual(providedDigest, expectedDigest)
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  return null;
}

/** CORS allowlist for browser calls from OWF / Okavillage. */
export function newsletterCorsHeaders(request: Request): HeadersInit {
  const raw = process.env['NEWSLETTER_CORS_ORIGINS'] ?? "https://www.oneworldfamily.app,https://oneworldfamily.app";
  const allowed = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}
