import { loadAuth } from "./auth";
import { isRemoteDishImage } from "./dishImage";

/** Uploads a compressed dish photo through our staff-authenticated server route. */
export async function uploadDishImage(id: string, dataUrl: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id)) throw new Error("bad_id");
  if (!dataUrl.startsWith("data:image/") || dataUrl.length > 2_800_000) throw new Error("bad_image");
  const user = (await loadAuth()).currentUser;
  if (!user) throw new Error("unauthorized");
  let token: string;
  try {
    token = await user.getIdToken();
  } catch {
    throw new Error("unauthorized");
  }
  let res: Response;
  try {
    res = await fetch("/api/upload", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ id, dataUrl }),
    });
  } catch {
    throw new Error("network");
  }
  const data: unknown = await res.json().catch(() => null);
  const url = data && typeof data === "object" && "url" in data ? (data as { url?: unknown }).url : undefined;
  if (!res.ok || !isRemoteDishImage(url)) {
    const code = data && typeof data === "object" && "error" in data ? (data as { error?: unknown }).error : "";
    const message = typeof code === "string" ? code : "";
    if (res.status === 401 || message === "unauthorized") throw new Error("unauthorized");
    if (res.status === 503 || message === "upload_unconfigured") throw new Error("upload_unconfigured");
    if (res.status === 429 || message === "too_many_requests") throw new Error("too_many_requests");
    throw new Error("upload_failed");
  }
  return url;
}
