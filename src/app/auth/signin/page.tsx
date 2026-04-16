'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';

type Step = 'choose' | 'phone' | 'otp';

export default function SignInPage() {
  const [step, setStep] = useState<Step>('choose');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendOTP() {
    if (!phone.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      if (res.ok) {
        setStep('otp');
      } else {
        const data = await res.json();
        setError(data.error ?? 'Failed to send OTP');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function verifyOTP() {
    if (!otp.trim()) return;
    setLoading(true);
    setError(null);
    const result = await signIn('phone-otp', {
      phone: phone.trim(),
      otp: otp.trim(),
      callbackUrl: '/play',
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      setError('Invalid or expired OTP. Please try again.');
    } else if (result?.url) {
      window.location.href = result.url;
    }
  }

  async function googleSignIn() {
    await signIn('google', { callbackUrl: '/play' });
  }

  async function guestSignIn() {
    const fp = navigator.userAgent + screen.width + screen.height;
    const hash = btoa(fp).slice(0, 32);
    await signIn('guest', { fingerprint: hash, callbackUrl: '/play' });
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'linear-gradient(160deg, #F0FDFA, #F8FAFC)' }}>
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* Header */}
        <div className="px-6 pt-8 pb-5 text-center"
          style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}>
          <div className="text-4xl mb-2">🧩</div>
          <h1 className="text-xl font-bold text-white">ShapeFit Daily</h1>
          <p className="text-emerald-100 text-sm mt-1">Sign in to track your scores</p>
        </div>

        <div className="px-6 py-6 space-y-3">

          {step === 'choose' && (
            <>
              {/* Google */}
              <button
                onClick={googleSignIn}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M17.64 9.2a10.3 10.3 0 0 0-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.87 2.68-6.62Z" fill="#4285F4"/>
                  <path d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.34C2.44 15.98 5.48 18 9 18Z" fill="#34A853"/>
                  <path d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3-2.34Z" fill="#FBBC05"/>
                  <path d="M9 3.58c1.32 0 2.5.45 3.44 1.34l2.58-2.58C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.95l3 2.34C4.67 5.16 6.66 3.58 9 3.58Z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </button>

              {/* Phone */}
              <button
                onClick={() => setStep('phone')}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-xl font-semibold text-white transition-colors"
                style={{ background: '#5FB3B3' }}
              >
                📱 Continue with Phone
              </button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative text-center">
                  <span className="px-2 bg-white text-xs text-slate-400">or</span>
                </div>
              </div>

              {/* Guest */}
              <button
                onClick={guestSignIn}
                className="w-full py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-500 hover:bg-slate-50"
              >
                Play as Guest (limited features)
              </button>
            </>
          )}

          {step === 'phone' && (
            <>
              <p className="text-sm text-slate-600 mb-2">
                Enter your phone number to receive a one-time code.
              </p>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1XXXXXXXXX"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-teal-400 text-slate-800"
                autoFocus
              />
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                onClick={sendOTP}
                disabled={loading || !phone.trim()}
                className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-60"
                style={{ background: '#5FB3B3' }}
              >
                {loading ? 'Sending…' : 'Send Code'}
              </button>
              <button onClick={() => setStep('choose')} className="w-full text-sm text-slate-400 py-1">
                ← Back
              </button>
            </>
          )}

          {step === 'otp' && (
            <>
              <p className="text-sm text-slate-600 mb-2">
                Enter the 6-digit code sent to <strong>{phone}</strong>.
              </p>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-teal-400 text-slate-800 text-center text-2xl tracking-widest font-mono"
                autoFocus
              />
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                onClick={verifyOTP}
                disabled={loading || otp.length < 6}
                className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-60"
                style={{ background: '#5FB3B3' }}
              >
                {loading ? 'Verifying…' : 'Verify'}
              </button>
              <button onClick={() => { setStep('phone'); setOtp(''); setError(null); }}
                className="w-full text-sm text-slate-400 py-1">
                ← Resend code
              </button>
            </>
          )}
        </div>

        <p className="px-6 pb-6 text-xs text-slate-400 text-center">
          By continuing, you agree to our terms of service.{' '}
          <Link href="/" className="text-teal-600">Back to home</Link>
        </p>
      </div>
    </div>
  );
}
