'use client';

import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function ForgotPasswordButton({ email }: { email: string }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSendReset = async () => {
    setStatus(null);

    if (!email || !email.trim()) {
      setStatus({ type: 'error', text: 'يرجى كتابة البريد الإلكتروني في الخانة أعلاه أولاً.' });
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/new-password`,
    });
    setLoading(false);

    if (error) {
      setStatus({ type: 'error', text: error.message });
    } else {
      setStatus({ type: 'success', text: 'تم إرسال رابط تعيين كلمة المرور إلى بريدك الإلكتروني.' });
    }
  };

  return (
    <div style={{ marginTop: 10 }}>
      <button
        type="button"
        onClick={handleSendReset}
        disabled={loading}
        style={{
          background: 'none',
          border: 'none',
          color: '#2563eb',
          cursor: 'pointer',
          padding: 0,
          fontSize: 14,
          textDecoration: 'underline',
        }}
      >
        {loading ? 'جاري إرسال الرابط...' : 'نسيت كلمة المرور؟'}
      </button>

      {status && (
        <p
          style={{
            color: status.type === 'success' ? 'green' : 'red',
            fontSize: 13,
            marginTop: 6,
          }}
        >
          {status.text}
        </p>
      )}
    </div>
  );
}
