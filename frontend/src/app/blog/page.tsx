"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";

import { fetchPost, getTitle } from "@/lib/api";
import type { Post } from "@/types/post";

function BlogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const id = searchParams.get("id");

  useEffect(() => {
    if (!id) {
      router.replace("/");
      return;
    }
    const postId = Number(id);
    fetchPost(postId)
      .then((data) => {
        setPost(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching post:", err);
        setError("Unable to load this post.");
        setLoading(false);
      });
  }, [id, router]);

  if (!id) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 mt-4">Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-400">{error || "Post not found"}</p>
          <button
            onClick={() => router.push("/")}
            className="mt-4 text-blue-500 hover:text-blue-700"
          >
            Go back home
          </button>
        </div>
      </div>
    );
  }

  const paragraphs = post.content
    .split("\n\n")
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <a
            href="/"
            className="text-slate-500 hover:text-slate-700 flex items-center gap-2"
          >
            ← Back to all posts
          </a>
        </div>
      </header>

      <article className="max-w-3xl mx-auto px-4 py-12">
        <div className="mb-6">
          <span
            className="inline-block bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-medium"
          >
            {post.category}
          </span>
          <span className="text-slate-400 text-sm ml-3">
            {new Date(post.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
        </div>

        <h1 className="text-4xl font-bold text-slate-800 mb-6">
          {getTitle(post)}
        </h1>

        <div className="max-w-none mb-12 space-y-6 text-slate-600 leading-relaxed">
          {paragraphs.map((p, i) => (
            <p key={i} className="mb-4">{p}</p>
          ))}
        </div>

        {post.sources && post.sources.length > 0 && (
          <div className="border-t border-slate-200 pt-8 mt-8">
            <h3 className="text-lg font-semibold text-slate-700 mb-4">Sources</h3>
            <ul className="space-y-3">
              {post.sources.slice(0, 5).map((source, idx) => (
                <li key={idx}>
                  <a
                    href={source.link}
                    className="text-blue-500 hover:text-blue-700 hover:underline transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {idx + 1}. {source.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      <footer className="bg-white border-t border-slate-200 py-8 mt-12">
        <div className="max-w-3xl mx-auto px-4 text-center text-slate-400 text-sm">
          <p>Powered by AI • Generated automatically from curated sources</p>
        </div>
      </footer>
    </div>
  );
}

export default function BlogPost() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">Loading…</div>}>
      <BlogContent />
    </Suspense>
  );
}