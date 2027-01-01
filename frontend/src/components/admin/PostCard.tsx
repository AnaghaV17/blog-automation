"use client";

import { categoryMeta, formatDate, getDomain, getPreview } from "@/lib/api";
import type { Post } from "@/types/post";

interface PostCardProps {
  post: Post;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  onDelete?: (id: number) => void;
  onEdit?: (post: Post) => void;
  onApprovePublish?: (id: number) => void;
  onAbort?: (id: number) => void;
  variant?: "awaiting" | "processing" | "pending" | "approved" | "rejected" | "aborted" | "failed";
  checking?: boolean;
}

const STAGE_LABELS: Record<string, string> = {
  queued: "Queued",
  waiting_in_queue: "Waiting in queue",
  searching_web: "Searching the web",
  generating_content: "Generating content",
  calling_gemini_api: "Calling AI",
  finalizing: "Finalizing",
};

const buttonBase =
  "inline-flex items-center rounded-md px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const buttonPrimary = `${buttonBase} bg-stone-900 text-white hover:bg-stone-800`;
const buttonSecondary = `${buttonBase} border border-stone-300 bg-white text-stone-700 hover:bg-stone-50`;
const buttonDanger = `${buttonBase} text-stone-500 hover:text-rose-700`;

export function PostCard({
  post,
  onApprove,
  onReject,
  onDelete,
  onEdit,
  onApprovePublish,
  onAbort,
  variant,
  checking,
}: PostCardProps) {
  const meta = categoryMeta(post.category);
  const stage =
    variant === "processing"
      ? STAGE_LABELS[post.processing_stage ?? ""] ?? "Processing"
      : null;

  return (
    <article className="rounded-lg border border-stone-200 bg-white p-5 transition-colors hover:border-stone-300 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${meta.pill}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
              {post.category}
            </span>
            <span className="text-[11px] uppercase tracking-[0.12em] text-stone-400">
              #{post.id}
            </span>
          </div>
          <a
            href={post.link}
            target="_blank"
            rel="noopener noreferrer"
            title={post.link}
            className="mt-2 block truncate text-xs text-stone-500 transition-colors hover:text-stone-900"
          >
            {getDomain(post.link)}
          </a>
        </div>

        <div className="text-right">
          {stage ? (
            <p className="text-xs text-stone-500">{stage}</p>
          ) : (
            <p className="text-xs text-stone-400">
              {formatDate(post.created_at, { month: "short", day: "numeric" })}
            </p>
          )}
        </div>
      </div>

      {variant === "pending" && post.content && (
        <p className="mt-4 line-clamp-3 border-t border-stone-100 pt-4 text-sm leading-relaxed text-stone-600">
          {getPreview(post.content)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
        {variant === "awaiting" && (
          <>
            {onApprove && (
              <button
                type="button"
                onClick={() => onApprove(post.id)}
                disabled={checking}
                className={buttonPrimary}
              >
                {checking ? "Checking…" : "Approve"}
              </button>
            )}
            {onReject && (
              <button
                type="button"
                onClick={() => onReject(post.id)}
                className={buttonSecondary}
              >
                Reject
              </button>
            )}
          </>
        )}

        {variant === "processing" && onAbort && (
          <button
            type="button"
            onClick={() => onAbort(post.id)}
            className={buttonSecondary}
          >
            Abort
          </button>
        )}

        {variant === "pending" && (
          <>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(post)}
                className={buttonSecondary}
              >
                Edit
              </button>
            )}
            {onApprovePublish && (
              <button
                type="button"
                onClick={() => onApprovePublish(post.id)}
                className={buttonPrimary}
              >
                Publish
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(post.id)}
                className={buttonDanger}
              >
                Reject
              </button>
            )}
          </>
        )}

        {(variant === "rejected" || variant === "aborted" || variant === "failed") &&
          onDelete && (
            <button
              type="button"
              onClick={() => onDelete(post.id)}
              className={buttonDanger}
            >
              Remove
            </button>
          )}
      </div>
    </article>
  );
}