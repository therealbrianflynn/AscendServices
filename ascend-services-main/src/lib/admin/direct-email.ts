import { InvalidEmailError, normalizeEmail } from "@/lib/auth/email-address";
import { getEmailTransport, EmailDeliveryError } from "@/lib/email";
import { log } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const ADMIN_DIRECT_TEMPLATE = "admin_direct";
export const ADMIN_EMAIL_ACTION = "ADMIN_EMAIL";
export const ADMIN_EMAIL_SUBJECT_MAX = 200;
export const ADMIN_EMAIL_MESSAGE_MAX = 5000;

export type DirectEmailField = "to" | "subject" | "message";
export type DirectEmailFieldError = "required" | "invalid" | "too_long";

export interface DirectEmailInput {
  to: string;
  subject: string;
  message: string;
}

export type ParsedDirectEmail =
  | { ok: true; email: DirectEmailInput }
  | { ok: false; field: DirectEmailField; error: DirectEmailFieldError };

export function parseDirectEmail(body: unknown): ParsedDirectEmail {
  if (typeof body !== "object" || body === null) {
    return { ok: false, field: "to", error: "required" };
  }
  const record = body as { to?: unknown; subject?: unknown; message?: unknown };

  let to: string;
  try {
    to = normalizeEmail(record.to);
  } catch (err) {
    if (err instanceof InvalidEmailError) {
      const raw = typeof record.to === "string" ? record.to.trim() : "";
      return { ok: false, field: "to", error: raw.length === 0 ? "required" : "invalid" };
    }
    throw err;
  }

  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  if (subject.length === 0) return { ok: false, field: "subject", error: "required" };
  if (subject.length > ADMIN_EMAIL_SUBJECT_MAX) {
    return { ok: false, field: "subject", error: "too_long" };
  }

  const message = typeof record.message === "string" ? record.message.trim() : "";
  if (message.length === 0) return { ok: false, field: "message", error: "required" };
  if (message.length > ADMIN_EMAIL_MESSAGE_MAX) {
    return { ok: false, field: "message", error: "too_long" };
  }

  return { ok: true, email: { to, subject, message } };
}

export function renderDirectEmail(message: string): string {
  return [message, "", "— Ascend Services"].join("\n");
}

/**
 * Sends one note from an admin. The message body is not written to the audit
 * trail or the log. A failed send writes nothing, so the admin can try again.
 */
export async function sendDirectEmail(
  email: DirectEmailInput,
  actorId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ messageId: string }> {
  let sent;
  try {
    sent = await getEmailTransport(env).send({
      to: email.to,
      subject: email.subject,
      template: ADMIN_DIRECT_TEMPLATE,
      text: renderDirectEmail(email.message),
    });
  } catch (err) {
    if (err instanceof EmailDeliveryError) throw err;
    throw new EmailDeliveryError(err instanceof Error && err.message.trim() ? err.message.trim() : "unknown");
  }

  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action: ADMIN_EMAIL_ACTION,
        metadata: {
          source: "admin_console",
          template: ADMIN_DIRECT_TEMPLATE,
          to: email.to,
          messageId: sent.messageId,
        },
      },
    });
  } catch (err) {
    log({
      level: "error",
      msg: "admin_email_audit_failed",
      actorId,
      action: ADMIN_EMAIL_ACTION,
      error: err instanceof Error && err.message.trim() ? err.message.trim() : "unknown",
    });
  }

  return { messageId: sent.messageId };
}
