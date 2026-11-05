"use client";

import { useEffect, useId, useState } from "react";

import {
  ADMIN_EMAIL_MESSAGE_MAX,
  ADMIN_EMAIL_SUBJECT_MAX,
} from "@/lib/admin/direct-email";

const FIELD =
  "mt-1 w-full rounded-xl border border-ascend-navy/15 bg-white px-3 py-2 text-ascend-navy";

const FIELD_ERRORS: Record<string, string> = {
  required: "Please fill this in.",
  invalid: "That does not look like an email address.",
  too_long: "That is longer than we can send — please shorten it.",
};

export interface EmailRecipient {
  name: string;
  email: string;
}

export function AdminEmailDialog({
  open,
  recipient,
  onClose,
}: {
  open: boolean;
  /** When set, the note goes to this person and the address cannot be edited. */
  recipient: EmailRecipient | null;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <EmailDialogForm
      key={recipient?.email ?? "compose"}
      recipient={recipient}
      onClose={onClose}
    />
  );
}

function EmailDialogForm({
  recipient,
  onClose,
}: {
  recipient: EmailRecipient | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const [to, setTo] = useState(recipient?.email ?? "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [field, setField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setField(null);
    try {
      const response = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: recipient?.email ?? to,
          subject,
          message,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        field?: string;
        reason?: string;
      } | null;
      if (!response.ok) {
        if (body?.error === "invalid_input" && body.field && body.reason) {
          setField(body.field);
          setError(FIELD_ERRORS[body.reason] ?? "Check the note and try again.");
          return;
        }
        setError("The message could not be sent. Please try again.");
        return;
      }
      onClose();
    } catch {
      setError("The message could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ascend-navy/40 px-4 py-8">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={onSubmit}
        className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-md ring-1 ring-ascend-navy/10"
      >
        <h2 id={titleId} className="text-xl font-semibold text-ascend-navy">
          {recipient ? `Email ${recipient.name}` : "Send an email"}
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          A short note from the ministry. The recipient can reply to the address
          the site sends from.
        </p>

        {recipient ? (
          <p className="mt-4 text-sm text-ascend-navy">
            To <span className="font-semibold">{recipient.email}</span>
          </p>
        ) : (
          <label className="mt-4 block text-sm font-semibold text-ascend-navy">
            To
            <input
              type="email"
              required
              autoFocus
              autoComplete="email"
              className={FIELD}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        )}

        <label className="mt-4 block text-sm font-semibold text-ascend-navy">
          Title
          <input
            required
            autoFocus={recipient !== null}
            maxLength={ADMIN_EMAIL_SUBJECT_MAX}
            className={FIELD}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>

        <label className="mt-4 block text-sm font-semibold text-ascend-navy">
          Message
          <textarea
            required
            rows={6}
            maxLength={ADMIN_EMAIL_MESSAGE_MAX}
            className={FIELD}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>

        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {field ? `${labelFor(field)}: ${error}` : error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-ascend-navy px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Sending…" : "Send"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ascend-navy/15 bg-white px-4 py-2.5 text-sm font-semibold text-ascend-navy"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function labelFor(field: string): string {
  if (field === "to") return "To";
  if (field === "subject") return "Title";
  if (field === "message") return "Message";
  return "Note";
}
