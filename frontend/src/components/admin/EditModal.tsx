"use client";

import { useState } from "react";
import type { Post } from "@/types/post";

interface EditModalProps {
  post: Post | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: number, content: string) => void;
  saving: boolean;
}

export default function EditModal({
  post,
  isOpen,
  onClose,
  onSave,
  saving,
}: EditModalProps) {
  const [content, setContent] = useState(post?.content ?? "");

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-post-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl border border-stone-200 bg-white shadow-2xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-6 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-stone-400">
              Edit post
            </p>
            <h2
              id="edit-post-title"
              className="mt-1 truncate font-serif text-xl text-stone-900"
            >
              {post.title || "Post content"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit dialog"
            className="rounded-md p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              className="h-4 w-4"
            >
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <label
            htmlFor="post-content"
            className="text-[11px] font-medium uppercase tracking-[0.14em] text-stone-500"
          >
            Content
          </label>
          <textarea
            id="post-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            className="mt-2 h-72 w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800 outline-none transition focus:border-stone-900 focus:ring-1 focus:ring-stone-900"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(post.id, content)}
            disabled={saving}
            className="inline-flex items-center rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}