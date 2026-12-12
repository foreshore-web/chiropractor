import { desc } from "drizzle-orm";

import { site_versions } from "@/db/schema";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff";
import { formatDate, formatTime } from "@/lib/time";

import { Restore } from "./restore";

export default async function History() {
  const user = await requireStaff("history");
  const { id, note, saved_by, saved_at } = site_versions;
  const versions = await getDb()
    .select({ id, note, saved_by, saved_at })
    .from(site_versions)
    .orderBy(desc(id));

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>History</h1>
          <p className="muted">
            Every change to the website, newest first. Restoring brings back all texts, images, services and
            prices from that moment. Bookings, opening hours and the online booking switch stay as they are
          </p>
        </div>
      </div>
      <ol className="plain access-list">
        {versions.map((version, index) => (
          <li key={version.id}>
            <span>
              <strong>{version.note}</strong>
              <span className="muted">
                Version {version.id}, {formatDate(version.saved_at)}, {formatTime(version.saved_at)}, by{" "}
                {version.saved_by}
              </span>
            </span>
            {index === 0 ? (
              <span className="muted">Live now</span>
            ) : (
              <Restore userId={user.id} version={version.id} />
            )}
          </li>
        ))}
        <li>
          <span>
            <strong>Starting content</strong>
            <span className="muted">The website as it was first built</span>
          </span>
          {versions.length === 0 ? (
            <span className="muted">Live now</span>
          ) : (
            <Restore userId={user.id} version={0} />
          )}
        </li>
      </ol>
    </>
  );
}
