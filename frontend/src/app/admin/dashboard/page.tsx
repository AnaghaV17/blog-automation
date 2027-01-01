"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient, type User } from "@supabase/supabase-js";

import {
  abortProcessing,
  approvePost,
  approveProcessing,
  checkSheets,
  deletePost,
  fetchPosts as fetchPostsApi,
  rejectProcessing,
  startProcessing,
  updatePost,
} from "@/lib/api";
import { PostCard } from "@/components/admin/PostCard";
import EditModal from "@/components/admin/EditModal";
import type { Post } from "@/types/post";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const ADMIN_API_KEY = process.env.NEXT_PUBLIC_ADMIN_API_KEY ?? "";

const BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (typeof window !== "undefined" &&
  window.location.pathname.startsWith("/blog-automation")
    ? "/blog-automation"
    : "");

const redirect = (path: string) => {
  window.location.href = `${BASE_PATH}${path}`;
};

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

type Variant =
  | "awaiting"
  | "processing"
  | "pending"
  | "approved"
  | "rejected"
  | "aborted"
  | "failed";

function SectionTitle({
  title,
  count,
  note,
}: {
  title: string;
  count: number;
  note?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-stone-200 pb-2.5">
      <h2 className="flex items-baseline gap-2 font-serif text-xl text-stone-900">
        {title}
        <span className="font-sans text-xs text-stone-400">{count}</span>
      </h2>
      {note && (
        <span className="hidden text-[11px] uppercase tracking-[0.14em] text-stone-400 sm:block">
          {note}
        </span>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [notification, setNotification] = useState<{
    type: string;
    message: string;
  } | null>(null);
  const [checkingSheets, setCheckingSheets] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);

  const showNotification = useCallback((type: string, message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  const fetchPosts = useCallback(async () => {
    try {
      const data = await fetchPostsApi();
      setPosts(data);
    } catch {
      showNotification("error", "Failed to connect to the API. Is the backend running?");
    }
  }, [showNotification]);

  useEffect(() => {
    let mounted = true;

    const checkUser = async () => {
      const sb = getSupabase();
      if (!sb) {
        if (mounted) redirect("/admin/login");
        return;
      }
      const { data } = await sb.auth.getUser();
      if (!data.user) {
        if (mounted) redirect("/admin/login");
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
  }, [fetchPosts]);

  const handleCheckSheets = async () => {
    if (!ADMIN_API_KEY) {
      showNotification("error", "Admin API key not configured on the frontend.");
      return;
    }
    setCheckingSheets(true);
    showNotification("info", "Checking Google Sheets for new links…");
    try {
      const data = await checkSheets(ADMIN_API_KEY);
      if (data.new_links_count > 0) {
        showNotification("success", `Found ${data.new_links_count} new link(s).`);
        await fetchPosts();
      } else if (data.duplicate_links_count > 0) {
        showNotification(
          "info",
          `${data.duplicate_links_count} duplicate link(s) already in the database.`,
        );
      } else {
        showNotification(
          "info",
          data.errors ? "Some sheets weren't accessible." : "No new links found.",
        );
      }
      if (data.errors) console.warn("Sheet errors:", data.errors);
    } catch {
      showNotification("error", "Failed to check Google Sheets");
    } finally {
      setCheckingSheets(false);
    }
  };

  const handleApproveProcessing = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await approveProcessing(id, ADMIN_API_KEY);
      showNotification("success", "Processing approved. Starting content generation…");
      await startProcessing(id, ADMIN_API_KEY);
      await fetchPosts();
    } catch {
      showNotification("error", "Failed to approve processing");
    }
  };

  const handleRejectProcessing = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await rejectProcessing(id, ADMIN_API_KEY);
      showNotification("info", "Processing rejected. It will be removed automatically in 10 minutes.");
      await fetchPosts();
    } catch {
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
    } catch {
      showNotification("error", "Failed to abort processing");
    }
  };

  const handleApprovePublish = async (id: number) => {
    if (!ADMIN_API_KEY) return;
    try {
      await approvePost(id, ADMIN_API_KEY);
      showNotification("success", "Post approved and published!");
      await fetchPosts();
    } catch {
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
    } catch {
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
    } catch {
      showNotification("error", "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    redirect("/");
  };

  const byStatus = (status: string) => posts.filter((post) => post.status === status);
  const awaiting = byStatus("awaiting_processing_approval");
  const processing = byStatus("processing");
  const pendingReview = byStatus("pending");
  const approved = byStatus("approved");
  const rejected = byStatus("processing_rejected");
  const aborted = byStatus("processing_aborted");
  const failed = byStatus("processing_failed");

  const renderPosts = (items: Post[], variant: Variant, empty: string) => (
    <div className="space-y-3">
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 bg-white/50 px-4 py-6 text-sm text-stone-500">
          {empty}
        </div>
      ) : (
        items.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            variant={variant}
            checking={checkingSheets}
            onApprove={handleApproveProcessing}
            onReject={handleRejectProcessing}
            onAbort={handleAbortProcessing}
            onEdit={handleEdit}
            onApprovePublish={handleApprovePublish}
            onDelete={handleDelete}
          />
        ))
      )}
    </div>
  );

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3]">
        <div className="h-8 w-8 animate-spin rounded-full border-[1.5px] border-stone-300 border-t-stone-900" />
      </div>
    );
  }

  const stats = [
    { label: "Awaiting", value: awaiting.length },
    { label: "Processing", value: processing.length },
    { label: "Pending review", value: pendingReview.length },
    { label: "Published", value: approved.length },
  ];

  return (
    <div className="min-h-screen bg-[#f7f6f3] text-[#1c1b19]">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#f7f6f3]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-baseline gap-2.5">
            <Link href="/" className="font-serif text-lg tracking-tight">
              AI Journal
            </Link>
            <span className="hidden text-[10px] uppercase tracking-[0.2em] text-stone-400 sm:inline">
              Dashboard
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckSheets}
              disabled={checkingSheets}
              className="rounded-md bg-stone-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {checkingSheets ? "Checking…" : "Check sheets"}
            </button>
            <button
              type="button"
              onClick={fetchPosts}
              className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-stone-900"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-500">
              Overview
            </p>
            <h1 className="mt-1 font-serif text-3xl tracking-tight text-stone-900">
              Post pipeline
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              Review generated drafts and manage the publishing queue.
            </p>
          </div>
          {!ADMIN_API_KEY && (
            <span className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
              Admin API key not configured
            </span>
          )}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-stone-200 bg-white px-4 py-4"
            >
              <p className="text-[11px] uppercase tracking-[0.14em] text-stone-500">
                {stat.label}
              </p>
              <p className="mt-1 font-serif text-3xl text-stone-900">{stat.value}</p>
            </div>
          ))}
        </div>

        <section className="mt-10">
          <SectionTitle
            title="Awaiting processing"
            count={awaiting.length}
            note="Approve to start"
          />
          {renderPosts(
            awaiting,
            "awaiting",
            "No links are waiting for approval.",
          )}
        </section>

        <section className="mt-10">
          <SectionTitle
            title="Processing"
            count={processing.length}
            note="Generated automatically"
          />
          {renderPosts(processing, "processing", "Nothing is processing right now.")}
        </section>

        <section className="mt-10">
          <SectionTitle
            title="Pending review"
            count={pendingReview.length}
            note="Needs a decision"
          />
          {renderPosts(
            pendingReview,
            "pending",
            "No drafts are waiting for review.",
          )}
        </section>

        {approved.length > 0 && (
          <section className="mt-10">
            <SectionTitle title="Published" count={approved.length} note="Live" />
            {renderPosts(approved, "approved", "")}
          </section>
        )}

        {rejected.length > 0 && (
          <section className="mt-10">
            <SectionTitle title="Rejected" count={rejected.length} />
            {renderPosts(rejected, "rejected", "")}
          </section>
        )}

        {aborted.length > 0 && (
          <section className="mt-10">
            <SectionTitle title="Aborted" count={aborted.length} />
            {renderPosts(aborted, "aborted", "")}
          </section>
        )}

        {failed.length > 0 && (
          <section className="mt-10">
            <SectionTitle title="Failed" count={failed.length} />
            {renderPosts(failed, "failed", "")}
          </section>
        )}

        <EditModal
          key={editingPost?.id ?? "closed"}
          post={editingPost}
          isOpen={!!editingPost}
          onClose={() => setEditingPost(null)}
          onSave={handleSaveEdit}
          saving={saving}
        />

        {notification && (
          <div
            role="status"
            className={`fixed right-4 top-4 z-50 max-w-sm rounded-lg border bg-white px-4 py-3 text-sm text-stone-800 shadow-lg ${
              notification.type === "success"
                ? "border-l-2 border-emerald-600"
                : notification.type === "error"
                  ? "border-l-2 border-rose-600"
                  : "border-l-2 border-stone-400"
            }`}
          >
            {notification.message}
          </div>
        )}
      </main>
    </div>
  );
}