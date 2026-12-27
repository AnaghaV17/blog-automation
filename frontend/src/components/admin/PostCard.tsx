"use client";

import { getDomain, getTitle, getPreview } from "@/lib/api";
import type { Post } from "@/types/post";

interface PostCardProps {
  post: Post;
  categoryColor: string;
  categoryIcon: string;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  onDelete?: (id: number) => void;
  onEdit?: (post: Post) => void;
  onApprovePublish?: (id: number) => void;
  processingStage?: string;
  onAbort?: (id: number) => void;
  variant?: "awaiting" | "processing" | "pending" | "approved" | "rejected" | "aborted" | "failed";
  checking?: boolean;
}

export const STATUS_LABELS: Record<string, string> = {
  awaiting_processing_approval: "Awaiting Processing Approval",
  processing: "Processing",
  pending: "Pending Review",
  approved: "Published",
  processing_rejected: "Rejected",
  processing_aborted: "Aborted",
  processing_failed: "Failed",
};

export const STATUS_BADGE: Record<string, string> = {
  awaiting_processing_approval: "bg-amber-100 text-amber-700 border-amber-400",
  processing: "bg-blue-100 text-blue-700 border-blue-400",
  pending: "bg-purple-100 text-purple-700 border-purple-400",
  approved: "bg-emerald-100 text-emerald-700 border-emerald-400",
  processing_rejected: "bg-rose-100 text-rose-700 border-rose-400",
  processing_aborted: "bg-orange-100 text-orange-700 border-orange-400",
  processing_failed: "bg-red-100 text-red-700 border-red-400",
};

export function PostCard({
  post,
  categoryColor,
  categoryIcon,
  onApprove,
  onReject,
  onDelete,
  onEdit,
  onApprovePublish,
  processingStage,
  onAbort,
  variant,
  checking,
}: PostCardProps) {
  const stageText: Record<string, string> = {
    queued: "📋 Queued",
    waiting_in_queue: "⏳ Waiting in queue",
    searching_web: "🔍 Searching web...",
    generating_content: "✍️ Generating content...",
    calling_gemini_api: "⚡ Calling AI...",
    finalizing: "✅ Finalizing...",
  };

  return (
    <article
      className={`bg-white rounded-lg shadow-md p-6 mb-6 border border-slate-200 ${
        STATUS_BADGE[variant || post.status] || "border-slate-200"
      }`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium ${categoryColor
              .replace("from-", "bg-")
              .replace("-to-", "-")} text-white`}
            style={{ backgroundImage: categoryColor }}
          >
            {post.category}
          </span>
          <p className="text-slate-600 mt-2 font-medium truncate md:max-w-[300px]">
            {post.link}
          </p>
        </div>
        <span className="text-slate-400 text-sm">ID: {post.id}</span>
      </div>

      {post.content && post.status === "pending" && (
        <div className="mb-4">
          <p className="text-sm font-medium text-slate-700 mb-1">Preview</p>
          <p className="text-slate-600 text-sm line-clamp-3">{getPreview(post.content)}</p>
        </div>
      )}

      {post.processing_stage && variant === "processing" && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-blue-500 text-xs font-medium animate-pulse">
            {stageText[post.processing_stage] || "Processing..."}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {variant === "awaiting" && (
          <>
            {onApprove && (
              <button
                onClick={() => onApprove(post.id)}
                disabled={checking}
                className="bg-emerald-500 text-white px-5 py-2 rounded-md hover:bg-emerald-600 disabled:opacity-60 text-sm font-medium transition-colors"
              >
                {checking ? "⏳" : "✓ Approve Processing"}
              </button>
            )}
            {onReject && (
              <button
                onClick={() => onReject(post.id)}
                className="bg-rose-400 text-white px-4 py-2 rounded-md hover:bg-rose-500 text-sm font-medium transition-colors"
              >
                ✕ Reject
              </button>
            )}
          </>
        )}
        {variant === "processing" && onAbort && (
          <button
            onClick={() => onAbort(post.id)}
            className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 text-sm font-medium transition-colors"
          >
            ⏹ Abort
          </button>
        )}
        {variant === "pending" && (
          <>
            {onEdit && (
              <button
                onClick={() => onEdit(post)}
                className="bg-indigo-500 text-white px-4 py-2 rounded-md hover:bg-indigo-600 text-sm font-medium transition-colors"
              >
                Edit Content
              </button>
            )}
            {onApprovePublish && (
              <button
                onClick={() => onApprovePublish(post.id)}
                className="bg-emerald-500 text-white px-5 py-2 rounded-md hover:bg-emerald-600 text-sm font-medium transition-colors"
              >
                ✓ Approve & Publish
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(post.id)}
                className="bg-rose-400 text-white px-4 py-2 rounded-md hover:bg-rose-500 text-sm font-medium transition-colors"
              >
                ✕ Reject / Delete
              </button>
            )}
          </>
        )}
        {(variant === "rejected" || variant === "aborted" || variant === "failed") && onDelete && (
          <button
            onClick={() => onDelete(post.id)}
            className="text-slate-400 hover:text-rose-500 text-sm"
          >
            Remove
          </button>
        )}
      </div>
    </article>
  );
}