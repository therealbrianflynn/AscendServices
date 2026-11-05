"use client";

import { useState } from "react";

import { AdminEmailDialog } from "./email-dialog";

/** Opens a blank note. The admin types the address, title, and message. */
export function SendEmailPanel() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 rounded-full bg-ascend-navy px-4 py-2.5 text-sm font-semibold text-white"
      >
        Write an email
      </button>
      <AdminEmailDialog open={open} recipient={null} onClose={() => setOpen(false)} />
    </>
  );
}
