import type { ReactNode } from "react";

import type { Member } from "@/lib/site";
import { imageUrl } from "@/lib/site-data";

/** One team member, laid out as photo, story and credentials. Pass a link to show in place of the credentials. */
export function Person({ member, link }: { member: Member; link?: ReactNode }) {
  const photo = imageUrl(member.photo);
  return (
    <section className={photo ? "section about with-photo" : "section about"}>
      {photo && <img src={photo} alt={member.name} loading="lazy" />}
      <div>
        <h2>{member.name}</h2>
        {member.title && <p className="muted">{member.title}</p>}
        {member.bio && <p className="bio">{member.bio}</p>}
        {link}
      </div>
      {!link && member.credentials.length > 0 && (
        <ul className="plain credentials">
          {member.credentials.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              {item.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
