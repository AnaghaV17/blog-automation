"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  CATEGORIES,
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  getDomain,
  getPreview,
  getTitle,
  fetchPosts,
} from "@/lib/api";
import type { Post } from "@/types/post";

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("Finance");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPosts()
      .then((data) => {
        setPosts(data.filter((p) => p.status === "approved"));
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching posts:", err);
        setError("Unable to load posts. Please try again later.");
        setLoading(false);
      });
  }, []);

  const filteredPosts = posts.filter((post) => post.category === selectedCategory);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-slate-800 text-center">AI Blog</h1>
          <p className="text-slate-500 text-center mt-1">
            Insights generated automatically from curated sources
          </p>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Category Tabs */}
        <div className="flex justify-center mb-8">
          <div className="flex space-x-1 bg-white p-1.5 rounded-xl shadow-sm border border-slate-200">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                aria-pressed={selectedCategory === category}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedCategory === category
                    ? "bg-slate-800 text-white shadow-md"
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block w-8 h-8 border-4 border-slate-800 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-400 mt-4">Loading posts...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="text-center py-12">
            <p className="text-rose-500">{error}</p>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                window.location.reload();
              }}
              className="mt-4 text-blue-500 hover:text-blue-700"
            >
              Retry
            </button>
          </div>
        )}

        {/* Posts - Card Grid */}
        {!loading && !error && (
          <>
            {filteredPosts.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-slate-400">No posts in this category yet.</p>
                <p className="text-slate-300 text-sm mt-2">
                  Check back soon for new content!
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredPosts.map((post) => (
                  <Link href={`/blog?id=${post.id}`} key={post.id} className="block">
                    <article className="bg-white rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all hover:border-slate-300 p-5">
                      <div className="flex gap-4">
                        <div
                          className={`w-20 h-20 rounded-lg bg-gradient-to-br ${
                            CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS["Mixed Bag"]
                          } flex items-center justify-center flex-shrink-0`}
                        >
                          <span className="text-white text-2xl">
                            {CATEGORY_ICONS[post.category]}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                              {getDomain(post.link)}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs text-slate-400">
                              {new Date(post.created_at).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          </div>

                          <h2 className="text-lg font-semibold text-slate-800 mb-1 truncate">
                            {getTitle(post)}
                          </h2>

                          <p className="text-slate-500 text-sm line-clamp-2">
                            {getPreview(post.content)}
                          </p>
                        </div>
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}

        <footer className="text-center mt-12 text-slate-400 text-sm">
          <p>Powered by AI • Generated automatically from curated sources</p>
        </footer>
      </div>
    </div>
  );
}