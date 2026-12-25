import Link from 'next/link';
import { LoginForm } from '@/components/LoginForm';

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-xl font-bold text-slate-900">Sign In</h1>
        <p className="mb-6 text-sm text-slate-500">Access the Personal Link Hub admin area.</p>
        <LoginForm />
        <div className="mt-4 text-center">
          <Link href="/" className="text-xs text-blue-600 hover:underline">
            Back to public site
          </Link>
        </div>
      </div>
    </main>
  );
}
