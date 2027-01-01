import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f6f3] px-6">
      <div className="text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-stone-400">
          404
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-stone-900">
          This page wandered off.
        </h1>
        <p className="mt-3 text-sm text-stone-500">
          The link may be broken, or the page may no longer exist.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-md bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800"
        >
          Back to all posts
        </Link>
      </div>
    </div>
  );
}