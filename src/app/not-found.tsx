import Link from "next/link";

export default function NotFound() {
  return (
    <main className="confirmation">
      <h1>This page doesn’t exist</h1>
      <p>The address may be mistyped, or the booking link incomplete.</p>
      <Link href="/" className="button">
        Go to the home page
      </Link>
    </main>
  );
}
