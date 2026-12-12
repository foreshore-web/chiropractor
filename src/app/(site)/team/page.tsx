import type { Metadata } from "next";

import { Person } from "@/components/person";
import { getSite } from "@/lib/site-data";

export const metadata: Metadata = { title: "Team" };

export default async function Team() {
  const { team, teamPage } = await getSite();
  return (
    <>
      <section className="page-head">
        <h1>{teamPage.title}</h1>
        {teamPage.lead && <p className="lead">{teamPage.lead}</p>}
      </section>
      <div className="people">
        {team.list
          .filter((member) => member.visible)
          .map((member) => (
            <Person key={member.id} member={member} />
          ))}
      </div>
    </>
  );
}
