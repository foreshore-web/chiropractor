import { getFiles } from "@/lib/site-data";
import { getStaff } from "@/lib/staff";

// Hosts such as Vercel refuse request bodies over 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Stores an image for the website. It goes live when the form that uses it is saved. */
export async function POST(request: Request) {
  if (!(await getStaff(undefined, "clinic", "team", "pages", "confirmation"))) return fail("UNAUTHENTICATED", 401);
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("INVALID_INPUT", 400);
  if (file.size > MAX_BYTES) return fail("FILE_TOO_LARGE", 413);
  const extension = EXTENSIONS[file.type];
  if (!extension) return fail("UNSUPPORTED_TYPE", 415);
  const key = `site/${crypto.randomUUID()}.${extension}`;
  await getFiles().upload(key, file, { contentType: file.type });
  return Response.json({ key });
}
