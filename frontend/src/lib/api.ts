import type { Post } from "@/types/post";

/**
 * Centralized API client.
 *
 * The backend URL is read from NEXT_PUBLIC_API_URL. In production this must
 * point to your deployed FastAPI backend (e.g. Render). The frontend itself
 * is a static export hosted on GitHub Pages and only calls the backend API.
 */
const API_URL = (() => {
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
})();



function logRequest(method: string, url: string, status?: number, body?: unknown) {
  console.debug(`[api] ${method} ${url}`, status !== undefined ? `-> ${status}` : "", body ?? "");
}

export async function fetchPosts(): Promise<Post[]> {
  const url = `${API_URL}/posts`;
  logRequest("GET", url);
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json().catch(() => null);
  logRequest("GET", url, res.status, data);
  if (!res.ok) throw new Error(`Failed to fetch posts: ${res.statusText}`);
  return data as Post[];
}

export async function fetchPost(id: number): Promise<Post> {
  const res = await fetch(`${API_URL}/posts/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch post: ${res.statusText}`);
  return (await res.json()) as Post;
}

export async function checkSheets(adminApiKey: string) {
  const res = await fetch(`${API_URL}/check_sheets`, {
    method: "POST",
    headers: { "X-API-Key": adminApiKey, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Failed to check sheets: ${res.statusText}`);
  return res.json();
}

export async function approveProcessing(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/approve_processing/${id}`, {
    method: "POST",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to approve processing");
  return res.json();
}

export async function rejectProcessing(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/reject_processing/${id}`, {
    method: "POST",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to reject processing");
  return res.json();
}

export async function abortProcessing(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/abort_processing/${id}`, {
    method: "POST",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to abort processing");
  return res.json();
}

export async function startProcessing(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/start_processing/${id}`, {
    method: "POST",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to start processing");
  return res.json();
}

export async function approvePost(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/approve_post/${id}`, {
    method: "PUT",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to approve post");
  return res.json();
}

export async function updatePost(id: number, payload: Partial<Post>, adminApiKey: string) {
  const res = await fetch(`${API_URL}/update_post/${id}`, {
    method: "PUT",
    headers: { "X-API-Key": adminApiKey, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update post");
  return res.json();
}

export async function deletePost(id: number, adminApiKey: string) {
  const res = await fetch(`${API_URL}/delete_post/${id}`, {
    method: "DELETE",
    headers: { "X-API-Key": adminApiKey },
  });
  if (!res.ok) throw new Error("Failed to delete post");
  return res.json();
}

export function getDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

export function getTitle(post: Post) {
  if (post.title) return post.title;
  try {
    return new URL(post.link).hostname.replace(/^www\./, "");
  } catch {
    return post.link.substring(0, 40);
  }
}

export function getPreview(content: string, limit = 120) {
  if (!content) return "";
  const firstPara = content.split("\n").find((p) => p.trim().length > 20) || "";
  return firstPara.substring(0, limit) + (firstPara.length > limit ? "..." : "");
}

export const CATEGORIES = ["Finance", "Business", "Technology", "Mixed Bag"] as const;

const CATEGORY_META = {
  Finance: {
    dot: "bg-emerald-700",
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-200/70",
  },
  Business: {
    dot: "bg-blue-700",
    pill: "bg-blue-50 text-blue-800 ring-blue-200/70",
  },
  Technology: {
    dot: "bg-violet-700",
    pill: "bg-violet-50 text-violet-800 ring-violet-200/70",
  },
  "Mixed Bag": {
    dot: "bg-amber-700",
    pill: "bg-amber-50 text-amber-800 ring-amber-200/70",
  },
} as const;

export type CategoryMeta = (typeof CATEGORY_META)[keyof typeof CATEGORY_META];

export function categoryMeta(category: string): CategoryMeta {
  return CATEGORY_META[category as keyof typeof CATEGORY_META] ?? CATEGORY_META["Mixed Bag"];
}

export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" },
) {
  return new Date(value).toLocaleDateString("en-US", options);
}