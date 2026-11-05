import type { Metadata } from "next";
import Link from "next/link";

import { listAdminRequests } from "@/lib/admin/requests";
import { listAdminUsers } from "@/lib/admin/users";
import { requireRoleForPage } from "@/lib/auth/page-guard";
import { ADMIN_ROLE } from "@/lib/auth/roles";
import { listAdminQuestions } from "@/lib/requests/ask-admin";
import { readSlaSettings } from "@/lib/settings/sla-settings";

import { AdminQuestions } from "./admin-questions";
import { SendEmailPanel } from "./send-email-panel";
import { PageIntro } from "../page-intro";
import { RequestsGrid } from "./requests-grid";
import { ServerRoster } from "./server-roster";
import { SlaSettingsForm } from "./sla-settings-form";
import { UsersGrid } from "./users-grid";
import { VolunteerImportPanel } from "./volunteer-import-panel";

export const metadata: Metadata = {
  title: "Admin console · Ascend Services",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Admin console (Spec v6 §6): the request pipeline, the member directory and
 * the SLA thresholds the monitor runs on.
 *
 * ADMIN only — the guard re-reads the role from the database, so revoking an
 * admin closes this page on their next navigation. Rows carry requester contact
 * details and street addresses, which is why nothing here is cached and nothing
 * here is logged.
 */
export default async function AdminConsolePage() {
  await requireRoleForPage(ADMIN_ROLE);

  const [requests, users, settings, questions] = await Promise.all([
    listAdminRequests(),
    listAdminUsers(),
    readSlaSettings(),
    listAdminQuestions(),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <PageIntro
        eyebrow="Ministry team"
        title="Admin console"
        image={{
          src: "/ministry/garden.jpg",
          alt: "Community members working together in a garden",
        }}
      >
        Every request and every member, plus the thresholds that decide when a
        request is overdue. Requester addresses are shown here so you can
        coordinate — please treat them as private.
      </PageIntro>

      <section className="mt-10" aria-labelledby="admin-email-heading">
        <h2 id="admin-email-heading" className="text-xl font-semibold text-ascend-navy">
          Send an email
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          Write a short note to a server, a requester, or any email address.
        </p>
        <SendEmailPanel />
      </section>

      <section className="mt-10" aria-labelledby="admin-sla-heading">
        <h2 id="admin-sla-heading" className="text-xl font-semibold text-ascend-navy">
          SLA thresholds
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          Every active admin is emailed when a help request stays unassigned
          longer than the alert below. The site checks about every 15 minutes.
        </p>
        <SlaSettingsForm settings={settings} />
      </section>

      <section className="mt-12" aria-labelledby="admin-questions-heading">
        <h2
          id="admin-questions-heading"
          className="text-xl font-semibold text-ascend-navy"
        >
          Questions from requesters
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          Notes sent from a private tracking page. Contact details stay on the
          request row below.
        </p>
        <AdminQuestions questions={questions} />
      </section>

      <section className="mt-12" aria-labelledby="admin-requests-heading">
        <h2
          id="admin-requests-heading"
          className="text-xl font-semibold text-ascend-navy"
        >
          Requests
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          Sort any column, or search across every field.
        </p>
        <RequestsGrid requests={requests} />
      </section>

      <section className="mt-12" aria-labelledby="admin-users-heading">
        <h2 id="admin-users-heading" className="text-xl font-semibold text-ascend-navy">
          Members
        </h2>
        <p className="mt-1 text-sm text-ascend-taupe">
          Add people, edit their details, set Admin, Server, or Requester, and
          deactivate accounts from user management.
        </p>
        <Link
          href="/admin/users"
          className="mt-4 inline-flex rounded-full bg-ascend-navy px-4 py-2.5 text-sm font-semibold text-white"
        >
          Manage users
        </Link>

        <h3
          id="admin-import-heading"
          className="mt-6 text-base font-semibold text-ascend-navy"
        >
          Bulk import
        </h3>
        <p className="mt-1 text-sm text-ascend-taupe">
          Upload a volunteer sheet. Members we already know gain the skills it
          lists; everyone else gets an account and a welcome email.
        </p>
        <VolunteerImportPanel />

        <UsersGrid users={users} />

        <h3 className="mt-8 text-base font-semibold text-ascend-navy">Server validation</h3>
        <p className="mt-1 text-sm text-ascend-taupe">
          A server can open the Help Wanted board only after you mark them validated.
          Admins always have access.
        </p>
        <ServerRoster users={users} />
      </section>
    </main>
  );
}
