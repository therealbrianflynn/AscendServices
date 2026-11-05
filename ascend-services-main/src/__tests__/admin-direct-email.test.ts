import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendEmail = vi.hoisted(() => vi.fn());

const prismaProxy = vi.hoisted(() => {
  const holder: { current: Record<string | symbol, unknown> | null } = { current: null };
  return {
    holder,
    proxy: new Proxy(
      {},
      {
        get: (_target, property) => holder.current?.[property],
      },
    ),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: prismaProxy.proxy }));
vi.mock("@/lib/logger", () => ({ log: vi.fn() }));
vi.mock("@/lib/email", () => ({
  getEmailTransport: () => ({ send: sendEmail }),
  EmailDeliveryError: class EmailDeliveryError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "EmailDeliveryError";
    }
  },
}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { cookies } from "next/headers";

import { POST as postAdminEmail } from "@/app/api/admin/email/route";
import {
  ADMIN_EMAIL_ACTION,
  ADMIN_DIRECT_TEMPLATE,
  parseDirectEmail,
  renderDirectEmail,
  sendDirectEmail,
} from "@/lib/admin/direct-email";
import { SESSION_COOKIE_NAME, signSession } from "@/lib/auth/session";
import { log } from "@/lib/logger";

import { createFakePrisma, type FakeMemberRow, type FakePrisma } from "./helpers/fake-prisma";

const SECRET = process.env.AUTH_SESSION_SECRET as string;
const MESSAGE = "The team can come by Thursday afternoon.";

const admin: FakeMemberRow = {
  id: "55555555-5555-4555-8555-555555555555",
  name: "Root Admin",
  email: "admin@ascend.test",
  role: "ADMIN",
  services_provided: [],
  bio: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

let db: FakePrisma;

function signIn(member: FakeMemberRow) {
  const cookie = signSession(
    { sub: member.id, email: member.email, role: "ADMIN" },
    SECRET,
    24,
  );
  vi.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME ? { name, value: cookie } : undefined,
  } as never);
}

beforeEach(() => {
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ transport: "log", messageId: "msg-1" });
  db = createFakePrisma([admin]);
  prismaProxy.holder.current = db.client as Record<string, unknown>;
  signIn(admin);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("parseDirectEmail", () => {
  it("accepts a title and message for a real address", () => {
    expect(
      parseDirectEmail({
        to: " Server@Ascend.Test ",
        subject: " Thursday ",
        message: `  ${MESSAGE}  `,
      }),
    ).toEqual({
      ok: true,
      email: {
        to: "server@ascend.test",
        subject: "Thursday",
        message: MESSAGE,
      },
    });
  });

  it("rejects a missing title, a blank message, and a bad address", () => {
    expect(parseDirectEmail({ to: "server@ascend.test", subject: " ", message: MESSAGE })).toEqual({
      ok: false,
      field: "subject",
      error: "required",
    });
    expect(parseDirectEmail({ to: "server@ascend.test", subject: "Hello", message: " " })).toEqual({
      ok: false,
      field: "message",
      error: "required",
    });
    expect(parseDirectEmail({ to: "not-an-email", subject: "Hello", message: MESSAGE })).toEqual({
      ok: false,
      field: "to",
      error: "invalid",
    });
  });
});

describe("sendDirectEmail", () => {
  it("sends the note and audits the recipient without storing the message", async () => {
    const sent = await sendDirectEmail(
      { to: "server@ascend.test", subject: "Thursday", message: MESSAGE },
      admin.id,
    );

    expect(sent).toEqual({ messageId: "msg-1" });
    expect(sendEmail).toHaveBeenCalledWith({
      to: "server@ascend.test",
      subject: "Thursday",
      template: ADMIN_DIRECT_TEMPLATE,
      text: renderDirectEmail(MESSAGE),
    });
    expect(db.auditLogs).toEqual([
      expect.objectContaining({
        actorId: admin.id,
        action: ADMIN_EMAIL_ACTION,
        metadata: {
          source: "admin_console",
          template: ADMIN_DIRECT_TEMPLATE,
          to: "server@ascend.test",
          messageId: "msg-1",
        },
      }),
    ]);
    expect(JSON.stringify(db.auditLogs)).not.toContain(MESSAGE);
    expect(JSON.stringify((log as ReturnType<typeof vi.fn>).mock.calls)).not.toContain(MESSAGE);
  });

  it("leaves no audit row when the send is rejected", async () => {
    sendEmail.mockRejectedValue(new Error("Email address is not verified"));

    await expect(
      sendDirectEmail(
        { to: "server@ascend.test", subject: "Thursday", message: MESSAGE },
        admin.id,
      ),
    ).rejects.toThrow(/not verified/);
    expect(db.auditLogs).toHaveLength(0);
  });
});

describe("POST /api/admin/email", () => {
  it("sends for an admin", async () => {
    const response = await postAdminEmail(
      new Request("http://localhost:3000/api/admin/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: "requester@ascend.test",
          subject: "We received your note",
          message: MESSAGE,
        }),
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ status: "sent", messageId: "msg-1" });
  });

  it("rejects a server", async () => {
    signIn({ ...admin, id: "44444444-4444-4444-8444-444444444444", role: "SERVER", email: "boaz@ascend.test" });
    db = createFakePrisma([
      admin,
      { ...admin, id: "44444444-4444-4444-8444-444444444444", role: "SERVER", email: "boaz@ascend.test" },
    ]);
    prismaProxy.holder.current = db.client as Record<string, unknown>;

    const response = await postAdminEmail(
      new Request("http://localhost:3000/api/admin/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: "requester@ascend.test",
          subject: "Hello",
          message: MESSAGE,
        }),
      }),
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
