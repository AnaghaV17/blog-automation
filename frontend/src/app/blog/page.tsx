"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

import { fetchPost, categoryMeta, formatDate, getTitle } from "@/lib/api";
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
      .catch(() => {
        setError("Unable to load this post.");
        setLoading(false);
      });
  }, [id, router]);

  if (!id) return null;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3]">
        <div className="h-8 w-8 animate-spin rounded-full border-[1.5px] border-stone-300 border-t-stone-900" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3] px-6">
        <div className="text-center">
          <p className="font-serif text-2xl text-stone-800">Post not found</p>
          <p className="mt-2 text-sm text-stone-500">
            {error ?? "This essay may no longer be available."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-block text-xs uppercase tracking-[0.16em] text-stone-900 underline underline-offset-4 hover:text-stone-500"
          >
            Back to all posts
          </Link>
        </div>
      </div>
    );
  }

  const paragraphs = post.content
    .split("\n\n")
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const meta = categoryMeta(post.category);

  return (
    <div className="min-h-screen bg-[#f7f6f3] text-[#1c1b19]">
      <header className="border-b border-stone-200/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="font-serif text-lg tracking-tight">
            AI Journal
          </Link>
          <Link
            href="/"
            className="text-[11px] uppercase tracking-[0.16em] text-stone-500 transition-colors hover:text-stone-900"
          >
            All posts
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-2xl px-6 py-14 sm:py-20">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${meta.pill}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {post.category}
          </span>
          <span className="text-[11px] uppercase tracking-[0.14em] text-stone-400">
            {formatDate(post.created_at)}
          </span>
        </div>

        <h1 className="mt-5 font-serif text-4xl leading-[1.1] tracking-tight text-stone-900 sm:text-5xl">
          {getTitle(post)}
        </h1>

        <div className="mt-8 border-t border-stone-200 pt-8">
          <div className="font-serif text-[19px] leading-[1.8] text-stone-800">
            {paragraphs.map((paragraph, index) => (
              <p
                key={index}
                className={index === 0 ? "text-[20px] leading-[1.7] text-stone-900" : "mt-5"}
              >
                {paragraph}
              </p>
            ))}
          </div>

          {post.sources && post.sources.length > 0 && (
            <div className="mt-12 border-t border-stone-200 pt-8">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-400">
                Sources
              </p>
              <ol className="mt-4 space-y-3">
                {post.sources.slice(0, 5).map((source, index) => (
                  <li key={`${source.link}-${index}`}>
                    <a
                      href={source.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-start gap-2 text-sm text-stone-600 transition-colors hover:text-stone-900"
                    >
                      <span className="mt-1.5 h-px w-3 shrink-0 bg-stone-300 group-hover:bg-stone-900" />
                      <span>{source.title || source.link}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </article>

      <footer className="border-t border-stone-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 text-xs text-stone-400">
          <span className="font-serif text-sm text-stone-500">AI Journal</span>
          <Link href="/" className="transition-colors hover:text-stone-700">
            All posts
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default function BlogPost() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3]">
          <div className="h-8 w-8 animate-spin rounded-full border-[1.5px] border-stone-300 border-t-stone-900" />
        </div>
      }
    >
      <BlogContent />
    </Suspense>
  );
}