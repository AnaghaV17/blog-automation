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

export async function fetchPosts(): Promise<Post[]> {
  const res = await fetch(`${API_URL}/posts`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch posts: ${res.statusText}`);
  return (await res.json()) as Post[];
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

export const CATEGORY_COLORS: Record<string, string> = {
  Finance: "from-green-500 to-emerald-600",
  Business: "from-blue-500 to-indigo-600",
  Technology: "from-purple-500 to-pink-600",
  "Mixed Bag": "from-orange-500 to-red-600",
};

export const CATEGORY_ICONS: Record<string, string> = {
  Finance: "💰",
  Business: "📈",
  Technology: "💻",
  "Mixed Bag": "📰",
};