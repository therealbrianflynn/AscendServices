"use client";

import { ROLE_LABELS } from "@/lib/admin/managed-user";
import type { AdminUserView } from "@/lib/admin/users";

import { createAdminColumnHelper, formatDay } from "./admin-grid";
import { DataGrid } from "./data-grid";

const NO_SKILLS = "No skills yet";

const helper = createAdminColumnHelper<AdminUserView>();

/** The member directory: who can sign in, and what they have volunteered for. */
const baseColumns = helper.columns([
  helper.accessor("name", { header: "Name" }),
  helper.accessor("email", { header: "Email" }),
  helper.accessor((user) => (user.phone.length > 0 ? user.phone : "No phone on file"), {
    id: "phone",
    header: "Phone",
  }),
  helper.accessor((user) => ROLE_LABELS[user.role], { id: "role", header: "Role" }),
  helper.accessor((user) => (user.active ? "Active" : "Deactivated"), {
    id: "active",
    header: "Status",
  }),
  helper.accessor(
    (user) =>
      user.services_provided.length > 0
        ? user.services_provided.join(", ")
        : NO_SKILLS,
    { id: "services_provided", header: "Skills" },
  ),
  helper.accessor((user) => formatDay(user.createdAt), {
    id: "createdAt",
    header: "Joined",
  }),
]);

function emailColumn(onEmail: (user: AdminUserView) => void) {
  return helper.accessor(() => "Email", {
    id: "emailAction",
    header: "Contact",
    enableSorting: false,
    cell: ({ row }) => (
      <button
        type="button"
        className="font-semibold text-ascend-sky-deep underline"
        onClick={(event) => {
          event.stopPropagation();
          onEmail(row.original);
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        Email
      </button>
    ),
  });
}

export function UsersGrid({
  users,
  selectedId = null,
  onSelect,
  onEmail,
}: {
  users: AdminUserView[];
  selectedId?: string | null;
  onSelect?: (user: AdminUserView) => void;
  /** Admin-only action. Opens a note addressed to that person. */
  onEmail?: (user: AdminUserView) => void;
}) {
  const columns = onEmail ? [...baseColumns, emailColumn(onEmail)] : baseColumns;

  return (
    <DataGrid
      columns={columns}
      data={users}
      caption="Members who can sign in, newest first"
      searchLabel="Search members"
      emptyMessage="No members have signed in yet."
      selectedId={selectedId}
      onSelect={onSelect}
    />
  );
}
