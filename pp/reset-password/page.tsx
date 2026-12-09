
'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');

    if (password.length < 8) {
      setMessage('كلمة المرور يجب ألا تقل عن 8 أحرف');
      return;
    }

    if (password !== confirmPassword) {
      setMessage('كلمتا المرور غير متطابقتين');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setMessage('تعذر تغيير كلمة المرور: ' + error.message);
      return;
    }

    setMessage('تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.');
    setPassword('');
    setConfirmPassword('');
  }

  return (
    <main dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-yellow-600/30 bg-slate-900 p-7 shadow-xl"
      >
        <h1 className="mb-2 text-center text-2xl font-bold text-yellow-400">
          A.M.B Cloud
        </h1>

        <h2 className="mb-6 text-center text-white text-lg">
          تعيين كلمة مرور جديدة
        </h2>

        <label className="mb-2 block text-sm text-slate-300">
          كلمة المرور الجديدة
        </label>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none"
          placeholder="أدخل كلمة المرور الجديدة"
        />

        <label className="mb-2 block text-sm text-slate-300">
          تأكيد كلمة المرور
        </label>
        <input
          type="password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mb-5 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none"
          placeholder="أعد كتابة كلمة المرور"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-yellow-500 p-3 font-bold text-slate-950 disabled:opacity-50"
        >
          {loading ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة'}
        </button>

        {message && (
          <p className="mt-4 text-center text-sm text-white">
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
