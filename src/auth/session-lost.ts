// Browser only. A full page load drops the Realtime client and the previous user's rows.
export function leaveSession() {
  window.location.assign("/admin");
}

// useLiveQuery retries a failed renewal every second, so stop calling the server after a 401.
let signedOut = false;

export async function renewOrLeave<T>(renew: () => Promise<Response>): Promise<T> {
  if (signedOut) throw new Error("Signed out");
  const response = await renew();
  if (response.status === 401) {
    signedOut = true;
    leaveSession();
    throw new Error("Signed out");
  }
  if (!response.ok) throw new Error(`Live query renewal failed: ${response.status}`);
  return (await response.json()) as T;
}
