'use client';

import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function UpdatePasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // 1. إرسال رمز التحقق (OTP) إلى البريد الإلكتروني
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('يرجى إدخال البريد الإلكتروني أولاً.');
      return;
    }

    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    setLoading(false);

    if (resetError) {
      setError(resetError.message);
    } else {
      setEmail(cleanEmail);
      setStep('verify');
      setMessage('تم إرسال رمز التحقق إلى بريدك الإلكتروني. أدخل الرمز وكلمة المرور الجديدة.');
    }
  };

  // 2. التحقق من الرمز وتحديث كلمة المرور مباشرة
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    const cleanEmail = email.trim();
    const cleanToken = token.trim();

    if (!cleanEmail || !cleanToken || !password) {
      setError('يرجى إدخال البريد الإلكتروني ورمز التحقق وكلمة المرور الجديدة.');
      return;
    }

    setLoading(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'recovery',
    });

    if (verifyError) {
      setLoading(false);
      setError(verifyError.message);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
    } else {
      setMessage('تم تحديث كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول.');
      setToken('');
      setPassword('');
      setStep('request');
    }
  };

  return (
    <div dir="rtl" style={{ maxWidth: 420, margin: '40px auto', padding: 20 }}>
      <h2>استعادة وتعيين كلمة مرور جديدة</h2>

      {step === 'request' ? (
        <form onSubmit={handleSendOtp}>
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: 10, marginBottom: 12 }}
          />
          <button type="submit" disabled={loading} style={{ width: '100%', padding: 10 }}>
            {loading ? 'جاري الإرسال...' : 'إرسال رمز التحقق (OTP)'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleUpdatePassword}>
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: 10, marginBottom: 12 }}
          />
          <input
            type="text"
            inputMode="numeric"
            placeholder="رمز التحقق (OTP)"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
            style={{ width: '100%', padding: 10, marginBottom: 12 }}
          />
          <input
            type="password"
            placeholder="كلمة المرور الجديدة"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: '100%', padding: 10, marginBottom: 12 }}
          />
          <button type="submit" disabled={loading} style={{ width: '100%', padding: 10, marginBottom: 8 }}>
            {loading ? 'جاري التحقق والتحديث...' : 'حفظ كلمة المرور'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSendOtp()}
            style={{ width: '100%', padding: 8 }}
          >
            إعادة إرسال الرمز
          </button>
        </form>
      )}

      {message && <p style={{ color: 'green', marginTop: 12 }}>{message}</p>}
      {error && <p style={{ color: 'red', marginTop: 12 }}>{error}</p>}
    </div>
  );
}
