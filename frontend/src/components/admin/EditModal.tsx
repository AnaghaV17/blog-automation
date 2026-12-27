"use client";

import { useState } from "react";
import { updatePost } from "@/lib/api";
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

  return (
    <>
      {isOpen && post && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-slate-700">Edit Post Content</h3>
              <button
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full h-64 p-3 border border-slate-300 rounded-md text-slate-700 resize-y focus:ring-2 focus:ring-blue-400 focus:border-transparent"
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => onSave(post.id, content)}
                disabled={saving}
                className="bg-emerald-500 text-white px-6 py-2 rounded-md hover:bg-emerald-600 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button onClick={onClose} className="bg-slate-300 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-400">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}