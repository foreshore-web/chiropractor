import { sql } from "drizzle-orm";
import Link from "next/link";

import { getDb } from "@/lib/db";
import { formatFile, readFile } from "@/lib/patient-schema";
import { requireStaff } from "@/lib/staff";
import { formatDate, formatTime } from "@/lib/time";

import { ContactLinks } from "../schedule-parts";
import { NewPatient } from "./forms";

const MAX_ROWS = 200;

type Row = {
  id: string;
  file_number: number;
  name: string;
  email: string;
  phone: string;
  visits: number;
  last: string | null;
  next: string | null;
};
type Props = { searchParams: Promise<{ q?: string | string[]; show?: string | string[] }> };

const when = (date: string | null) => {
  if (!date) return "None";
  const at = new Date(date);
  return `${formatDate(at)} ${at.getFullYear()}, ${formatTime(at)}`;
};

export default async function Patients({ searchParams }: Props) {
  const user = await requireStaff("patients");
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const archived = query.show === "archived";
  // Search for the typed text itself: % and _ are wildcards in LIKE.
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  // Only what looks like part of a phone number, so "P-0005" does not match every phone with a 5.
  const digits = /^[\d\s()+.-]{3,}$/.test(search) ? search.replace(/\D/g, "") : "";
  const { rows } = await getDb().execute<Row>(sql`
    select p.id, p.file_number, p.name, p.email, p.phone,
      count(b.id) filter (where b.status = 'booked' and b.ends_at <= now())::int as visits,
      max(b.starts_at) filter (where b.status = 'booked' and b.ends_at <= now()) as last,
      min(b.starts_at) filter (where b.status = 'booked' and b.ends_at > now()) as next
    from patients p left join bookings b on b.patient_id = p.id
    where p.archived = ${archived}
      and (p.name ilike ${pattern} or p.email ilike ${pattern} or p.file_number = ${readFile(search)}
        or (${digits} <> '' and regexp_replace(p.phone, '\\D', '', 'g') like ${`%${digits}%`}))
    group by p.id order by lower(p.name), p.file_number limit ${MAX_ROWS}`);

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Patient files</h1>
          <p className="muted">For the office only. Every time a file is opened or changed, it is recorded</p>
        </div>
        <form className="search">
          {archived && <input type="hidden" name="show" value="archived" />}
          <input
            key={search}
            type="search"
            name="q"
            defaultValue={search}
            aria-label="Search by name, email, phone or file number"
            placeholder="Name, email, phone, file"
          />
          <button type="submit" className="button secondary small">
            Search
          </button>
        </form>
      </div>
      <nav aria-label="Files to show" className="tabs">
        <Link href="/admin/patients" aria-current={archived ? undefined : "page"}>
          Active
        </Link>
        <Link href="/admin/patients?show=archived" aria-current={archived ? "page" : undefined}>
          Archived
        </Link>
      </nav>
      {!archived && <NewPatient userId={user.id} />}
      {rows.length === 0 ? (
        <p className="muted">{search ? `Nothing matches “${search}”` : "No files here"}</p>
      ) : (
        <div className="table-scroll">
          <table className="records">
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Patient</th>
                <th scope="col">Past visits</th>
                <th scope="col">Last visit</th>
                <th scope="col">Next visit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatFile(row.file_number)}</td>
                  <td>
                    {/* Opening a file is recorded, so don't load it before someone clicks. */}
                    <Link href={`/admin/patients/${row.id}`} prefetch={false}>
                      <strong>{row.name}</strong>
                    </Link>
                    <span className="muted">
                      <ContactLinks row={row} />
                    </span>
                  </td>
                  <td>{row.visits}</td>
                  <td>{when(row.last)}</td>
                  <td>{when(row.next)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === MAX_ROWS && <p className="muted">Showing the first {MAX_ROWS}. Search to find others</p>}
    </>
  );
}
