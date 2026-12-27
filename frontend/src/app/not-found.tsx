import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-slate-800">404</h1>
        <p className="mt-2 text-lg text-slate-500">Page not found</p>
        <p className="mt-4 text-slate-400">
          The page you're looking for doesn't exist.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block px-6 py-3 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors text-sm font-medium"
        >
          Go back home
        </Link>
      </div>
    </div>
  );
}