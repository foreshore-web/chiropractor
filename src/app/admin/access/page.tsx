import { sql } from "drizzle-orm";

import { type Areas, covers, describeAreas } from "@/lib/areas";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

import { Invite, ManagePerson } from "./controls";

export default async function Access() {
  const user = await requireStaff("access");
  // Neon Auth owns the user table, so it isn't in the Drizzle schema.
  const { rows } = await getDb().execute<{ id: string; name: string; email: string; areas: Areas }>(sql`
    select u.id, u.name, u.email, s.areas from staff s
    join neon_auth."user" u on u.id = s.user_id
    order by u.name, u.email`);

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Access</h1>
          <p className="muted">
            Who can open this admin, and which parts. People shown on the website are under Team
          </p>
        </div>
      </div>
      <ul className="plain access-list">
        {rows.map((person) => (
          <li key={person.id}>
            <span>
              <strong>{person.name || person.email}</strong>
              <span className="muted">{person.email}</span>
              <span>{describeAreas(person.areas)}</span>
            </span>
            {person.id === user.id && <span className="muted">You</span>}
            {person.id !== user.id && covers(user.areas, person.areas) && (
              <ManagePerson
                userId={user.id}
                own={user.areas}
                person={{ id: person.id, name: person.name || person.email, areas: person.areas }}
              />
            )}
          </li>
        ))}
      </ul>
      <Invite userId={user.id} own={user.areas} />
    </>
  );
}
