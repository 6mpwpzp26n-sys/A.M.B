'use client';

import Link from 'next/link';

export default function ForgotPasswordButton() {
  return (
    <Link
      href="/update-password"
      className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-4"
    >
      نسيت كلمة المرور؟
    </Link>
  );
}
