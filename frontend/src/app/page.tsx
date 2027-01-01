"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  CATEGORIES,
  categoryMeta,
  formatDate,
  getDomain,
  getPreview,
  getTitle,
  fetchPosts,
} from "@/lib/api";
import type { Post } from "@/types/post";

const FILTERS = ["All", ...CATEGORIES] as const;

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = useCallback(() => {
    fetchPosts()
      .then((data) => {
        setPosts(data.filter((post) => post.status === "approved"));
        setError(null);
      })
      .catch(() => {
        setError("Unable to load posts. Please try again later.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const retry = () => {
    setError(null);
    setLoading(true);
    loadPosts();
  };

  const filteredPosts =
    selectedCategory === "All"
      ? posts
      : posts.filter((post) => post.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#f7f6f3] text-[#1c1b19]">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#f7f6f3]/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl tracking-tight">AI Journal</span>
            <span className="hidden text-[10px] uppercase tracking-[0.22em] text-stone-400 sm:inline">
              Essays
            </span>
          </Link>
          <Link
            href="/admin/login"
            className="text-[11px] uppercase tracking-[0.16em] text-stone-500 transition-colors hover:text-stone-900"
          >
            Admin
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24 pt-14 sm:pt-20">
        <div className="mb-10 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-500">
            Selected writing
          </p>
          <h1 className="mt-3 font-serif text-4xl leading-[1.08] tracking-tight text-stone-900 sm:text-5xl">
            Ideas, distilled from the source.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-stone-600 sm:text-base">
            Essays on finance, business, and technology — generated from credible
            sources and reviewed before publication.
          </p>
        </div>

        <nav
          aria-label="Filter by category"
          className="mb-8 flex flex-wrap gap-x-5 gap-y-2 border-b border-stone-200 pb-4"
        >
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setSelectedCategory(filter)}
              aria-pressed={selectedCategory === filter}
              className={`border-b-2 pb-1 text-[13px] transition-colors ${
                selectedCategory === filter
                  ? "border-stone-900 text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              {filter}
            </button>
          ))}
        </nav>

        {loading && (
          <div className="divide-y divide-stone-200">
            {[0, 1, 2].map((item) => (
              <div key={item} className="py-8">
                <div className="h-5 w-28 animate-pulse rounded-full bg-stone-200/80" />
                <div className="mt-4 h-7 w-3/4 animate-pulse rounded bg-stone-200/80" />
                <div className="mt-3 h-4 w-full animate-pulse rounded bg-stone-200/60" />
                <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-stone-200/60" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="py-16 text-center">
            <p className="text-stone-600">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 text-xs uppercase tracking-[0.16em] text-stone-900 underline underline-offset-4 hover:text-stone-500"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {filteredPosts.length === 0 ? (
              <div className="py-20 text-center">
                <p className="font-serif text-2xl text-stone-800">Nothing here yet.</p>
                <p className="mt-2 text-sm text-stone-500">
                  New essays are added as they are reviewed and published.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-200">
                {filteredPosts.map((post) => {
                  const meta = categoryMeta(post.category);
                  return (
                    <Link
                      key={post.id}
                      href={`/blog?id=${post.id}`}
                      className="group block py-8 transition-opacity hover:opacity-80"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${meta.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {post.category}
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.14em] text-stone-400">
                          {formatDate(post.created_at, { month: "short", day: "numeric" })}
                        </span>
                        <span className="text-stone-300">/</span>
                        <span className="text-xs text-stone-400">{getDomain(post.link)}</span>
                      </div>

                      <h2 className="mt-3 font-serif text-2xl leading-snug tracking-tight text-stone-900 transition-colors group-hover:text-stone-500 sm:text-[28px]">
                        {getTitle(post)}
                      </h2>

                      <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-stone-600">
                        {getPreview(post.content)}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-stone-200">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-6 py-6 text-xs text-stone-400 sm:flex-row sm:items-center sm:justify-between">
          <p>AI Journal — generated from curated sources.</p>
          <Link href="/admin/login" className="transition-colors hover:text-stone-700">
            Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}