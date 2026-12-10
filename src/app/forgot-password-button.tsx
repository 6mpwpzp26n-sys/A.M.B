'use client';

import Link from 'next/link';

type ForgotPasswordButtonProps = {
  email?: string;
};

export default function ForgotPasswordButton({ email = '' }: ForgotPasswordButtonProps) {
  const href = email
    ? `/update-password?email=${encodeURIComponent(email)}`
    : '/update-password';

  return (
    <Link
      href={href}
      className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-4"
    >
      نسيت كلمة المرور؟
    </Link>
  );
}
