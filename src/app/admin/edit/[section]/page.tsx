import { desc } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { newsletter_signups } from "@/db/schema";
import { getDb } from "@/lib/db";
import { mailReady } from "@/lib/mail";
import { getSite, imageBase } from "@/lib/site-data";
import { isSection } from "@/lib/site-schema";
import { requireStaff } from "@/lib/staff";
import { formatDate } from "@/lib/time";

import { SectionForm } from "../../section-form";
import { areaOf, sections, textSections } from "../../sections";
import { Signups } from "./signups";

export default async function Edit({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const user = await requireStaff(areaOf(section));
  const site = await getSite();
  const { title, description } = sections[section];
  const signups =
    section === "newsletter"
      ? await getDb().select().from(newsletter_signups).orderBy(desc(newsletter_signups.created_at))
      : null;

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{description}</p>
        </div>
      </div>
      {textSections.includes(section) && (
        <nav aria-label="Pages" className="tabs">
          {textSections.map((key) => (
            <Link key={key} href={`/admin/edit/${key}`} aria-current={key === section ? "page" : undefined}>
              {sections[key].title}
            </Link>
          ))}
        </nav>
      )}
      <SectionForm
        key={section}
        section={section}
        initial={site[section]}
        version={site.version}
        userId={user.id}
        imageBase={imageBase()}
        site={site}
        mailReady={mailReady()}
      />
      {signups && (
        <Signups
          userId={user.id}
          signups={signups.map((item) => ({ email: item.email, date: formatDate(item.created_at) }))}
        />
      )}
    </>
  );
}
