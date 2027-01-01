"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

import {
  fetchPosts as fetchPostsApi,
  checkSheets,
  approveProcessing,
  rejectProcessing,
  abortProcessing,
  startProcessing,
  approvePost,
  updatePost,
  deletePost,
  CATEGORIES,
  CATEGORY_COLORS,
  CATEGORY_ICONS,
} from "@/lib/api";
import { PostCard } from "@/components/admin/PostCard";
import EditModal from "@/components/admin/EditModal";
import type { Post } from "@/types/post";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const ADMIN_API_KEY = process.env.NEXT_PUBLIC_ADMIN_API_KEY ?? "";

// Lazily create the Supabase client only on the client side.
// Creating it at module scope breaks static export when env vars are
// placeholders (e.g. during `next build` on GitHub Pages).
let supabaseClient: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!supabaseClient && SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return supabaseClient;
}

const CATEGORY_LABEL_COLOR: Record<string, string> = {
  Finance: "bg-green-100 text-green-700",
  Business: "bg-blue-100 text-blue-700",
  Technology: "bg-purple-100 text-purple-700",
  "Mixed Bag": "bg-orange-100 text-orange-700",
};

export default function AdminDashboard() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [user, setUser] = useState<any>(null);
  const [notification, setNotification] = useState<{ type: string; message: string } | null>(null);
  const [checkingSheets, setCheckingSheets] = useState(false);
  const [expandedPosts, setExpandedPosts] = useState<Set<number>>(new Set());
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    const checkUser = async () => {
      const sb = getSupabase();
      if (!sb) {
        if (mounted) window.location.href = "/admin/login";
        return;
      }
      const { data } = await sb.auth.getUser();
      if (!data.user) {
        if (mounted) window.location.href = "/admin/login";
      } else if (mounted) {
        setUser(data.user);
      }
    };
    checkUser();
    fetchPosts();

    const interval = setInterval(fetchPosts, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const fetchPosts = async () => {
    try {
      const data = await fetchPostsApi();
      setPosts(data);
    } catch (error) {
      console.error("Error fetching posts:", error);
      showNotification("error", "Failed to connect to the API. Is the backend running?");
    }
  };

  const showNotification = (type: string, message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleCheckSheets = async () => {
    if (!ADMIN_API_KEY) {
      showNotification("error", "Admin API key not configured on the frontend.");
      return;
    }
    setCheckingSheets(true);
    showNotification("info", "Checking Google Sheets for new links...");
    try {
      const data = await checkSheets(ADMIN_API_KEY);
      if (data.new_links_count > 0) {
        showNotification("success", `Found ${data.new_links_count} new link(s)!`);
        await fetchPosts();
      } else if (data.duplicate_links_count > 0) {
        showNotification("info", `${data.duplicate_links_count} duplicate link(s) already in the database.`);
      } else {
        showNotification("info", data.errors ? "Some sheets weren't accessible." : "No new links found.");
      }
      if (data.errors) console.warn("Sheet errors:", data.errors);
    } catch (error) {
      showNotification("error", "Failed to check Google Sheets");
    } finally {
      setCheckingSheets(false);
    }
  };

  const handleApproveProcessing = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await approveProcessing(id, ADMIN_API_KEY);
      showNotification("success", "Processing approved! Starting content generation...");
      await startProcessing(id, ADMIN_API_KEY);
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to approve processing");
    }
  };

  const handleRejectProcessing = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await rejectProcessing(id, ADMIN_API_KEY);
      showNotification("info", "Processing rejected. Will auto-delete after 10 minutes.");
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to reject processing");
    }
  };

  const handleAbortProcessing = async (id: number) => {
    if (!confirm("Are you sure you want to abort processing for this post?")) return;
    if (!ADMIN_API_KEY) return;
    try {
      await abortProcessing(id, ADMIN_API_KEY);
      showNotification("info", "Processing aborted.");
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to abort processing");
    }
  };

  const handleStartProcessing = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await startProcessing(id, ADMIN_API_KEY);
      showNotification("success", "Processing started!");
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to start processing");
    }
  };

  const handleApprovePublish = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await approvePost(id, ADMIN_API_KEY);
      showNotification("success", "Post approved and published!");
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to approve post");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    if (!ADMIN_API_KEY) return;
    try {
      await deletePost(id, ADMIN_API_KEY);
      showNotification("success", "Post deleted");
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to delete post");
    }
  };

  const handleEdit = (post: Post) => {
    setEditingPost(post);
    setEditContent(post.content);
  };

  const handleSaveEdit = async () => {
    if (!editingPost || !ADMIN_API_KEY) return;
    setSaving(true);
    try {
      await updatePost(editingPost.id, { content: editContent }, ADMIN_API_KEY);
      showNotification("success", "Changes saved");
      setEditingPost(null);
      await fetchPosts();
    } catch (error) {
      showNotification("error", "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };


  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">Loading…</div>
      </div>
    );
  }

  const byStatus = (status: string) => posts.filter((p) => p.status === status);
  const awaiting = byStatus("awaiting_processing_approval");
  const processing = byStatus("processing");
  const pendingReview = byStatus("pending");
  const approved = byStatus("approved");
  const rejected = byStatus("processing_rejected");
  const aborted = byStatus("processing_aborted");
  const failed = byStatus("processing_failed");

  const toggleExpand = (postId: number) => {
    setExpandedPosts((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const isExpanded = (id: number) => expandedPosts.has(id);

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      {notification && (
        <div className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 flex items-center gap-2 ${
          notification.type === "success"
            ? "bg-emerald-500 text-white"
            : notification.type === "error"
              ? "bg-rose-500 text-white"
              : "bg-blue-500 text-white"
        }`}>
          {notification.type === "success" ? "✓" : notification.type === "error" ? "✕" : "ℹ"}
          {notification.message}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-semibold text-slate-700">Admin Dashboard</h1>
          <div className="flex gap-2 items-center">
            <button
              onClick={handleCheckSheets}
              disabled={checkingSheets}
              className="px-4 py-2 rounded-md hover:bg-slate-200 disabled:opacity-50 transition-colors text-slate-600"
              title="Check Google Sheets for new links"
            >
              {checkingSheets ? "⏳ Checking…" : "📥 Check Sheets"}
            </button>
            <button
              onClick={fetchPosts}
              className="text-slate-500 hover:text-slate-700"
              title="Refresh"
            >
              ↻
            </button>
            <button
              onClick={() => getSupabase()?.auth.signOut().then(() => window.location.href = "/")}
              className="text-slate-500 hover:text-slate-700 px-2"
              title="Logout"
            >
              Logout
            </button>
          </div>
        </div>

        {!ADMIN_API_KEY && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg mb-6 text-sm">
            ⚠️ NEXT_PUBLIC_ADMIN_API_KEY is not configured. Admin actions will fail until it is set.
          </div>
        )}

        <section className="mb-12">
          <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-amber-400 rounded-full"></span>
            Awaiting Processing Approval ({awaiting.length})
          </h2>
          {awaiting.length === 0 ? (
            <p className="text-slate-400">No new links. Use "Check Sheets" above to import from Google Sheets.</p>
          ) : (
            <div className="grid gap-4">
              {awaiting.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="awaiting"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  onApprove={handleApproveProcessing}
                  onReject={handleRejectProcessing}
                  checking={checkingSheets}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-blue-400 rounded-full animate-pulse"></span>
            Processing ({processing.length})
          </h2>
          {processing.length === 0 ? (
            <p className="text-slate-400">No posts currently processing.</p>
          ) : (
            <div className="grid gap-4">
              {processing.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="processing"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  processingStage={post.processing_stage}
                  onAbort={handleAbortProcessing}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-purple-400 rounded-full"></span>
            Pending Review ({pendingReview.length})
          </h2>
          {pendingReview.length === 0 ? (
            <p className="text-slate-400">No posts pending review.</p>
          ) : (
            <div className="grid gap-4">
              {pendingReview.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="pending"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  onEdit={handleEdit}
                  onApprovePublish={handleApprovePublish}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </section>

        {approved.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
              <span className="w-3 h-3 bg-emerald-400 rounded-full"></span>
              Published Posts ({approved.length})
            </h2>
            {CATEGORIES.map((category) => {
              const categoryPosts = approved.filter((p) => p.category === category);
              if (categoryPosts.length === 0) return null;
              return (
                <div key={category} className="mb-6">
                  <h3 className="text-lg font-medium text-slate-500 mb-3 flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${CATEGORY_LABEL_COLOR[category]}`}>
                      {category}
                    </span>
                    <span className="text-slate-400 text-sm">({categoryPosts.length})</span>
                  </h3>
                  <div className="space-y-3">
                    {categoryPosts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        variant="approved"
                        categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                        categoryIcon={CATEGORY_ICONS[post.category]}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {rejected.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
              <span className="w-3 h-3 bg-rose-400 rounded-full"></span>
              Rejected ({rejected.length})
            </h2>
            <div className="grid gap-4">
              {rejected.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="rejected"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  onDelete={handleDelete}
                />
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Rejected posts are auto-deleted after 10 minutes.
            </p>
          </section>
        )}

        {aborted.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
              <span className="w-3 h-3 bg-orange-400 rounded-full"></span>
              Aborted ({aborted.length})
            </h2>
            <div className="grid gap-4">
              {aborted.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="aborted"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        )}

        {failed.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-medium text-slate-600 mb-4 flex items-center gap-2">
              <span className="w-3 h-3 bg-red-400 rounded-full"></span>
              Failed ({failed.length})
            </h2>
            <div className="grid gap-4">
              {failed.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="failed"
                  categoryColor={CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]}
                  categoryIcon={CATEGORY_ICONS[post.category]}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        )}

        <EditModal
          post={editingPost}
          isOpen={!!editingPost}
          onClose={() => setEditingPost(null)}
          onSave={handleSaveEdit}
          saving={saving}
        />
      </div>
    </div>
  );
}