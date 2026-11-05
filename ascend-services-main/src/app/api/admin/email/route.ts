import { NextResponse } from "next/server";

import { parseDirectEmail, sendDirectEmail } from "@/lib/admin/direct-email";
import { requireRole } from "@/lib/auth/guard";
import { ADMIN_ROLE } from "@/lib/auth/roles";
import { EmailDeliveryError } from "@/lib/email";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = { "cache-control": "no-store" } as const;

/**
 * POST /api/admin/email — an admin sends one plain note.
 * The body is `{ to, subject, message }`. The message stays out of the log.
 */
export async function POST(request: Request) {
  const guarded = await requireRole(ADMIN_ROLE);
  if (!guarded.ok) return guarded.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_body" },
      { status: 400, headers: PRIVATE_HEADERS },
    );
  }

  const parsed = parseDirectEmail(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "invalid_input", field: parsed.field, reason: parsed.error },
      { status: 400, headers: PRIVATE_HEADERS },
    );
  }

  try {
    const sent = await sendDirectEmail(parsed.email, guarded.session.sub);
    return NextResponse.json(
      { status: "sent", messageId: sent.messageId },
      { status: 201, headers: PRIVATE_HEADERS },
    );
  } catch (err) {
    const deliveryFailed = err instanceof EmailDeliveryError;
    log({
      level: "error",
      msg: "admin_email_failed",
      actorId: guarded.session.sub,
      error: err instanceof Error && err.message.trim() ? err.message.trim() : "unknown",
    });
    return NextResponse.json(
      { error: deliveryFailed ? "email_failed" : "admin_email_failed" },
      { status: deliveryFailed ? 502 : 500, headers: PRIVATE_HEADERS },
    );
  }
}
