'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { PACKS } from '@/types/game';
import type { PackType, PaymentMethod } from '@/types/game';

const PAYMENT_METHODS = [
  { id: 'sslcommerz' as PaymentMethod, label: 'bKash', icon: '📱', sub: 'via SSLCommerz' },
  { id: 'sslcommerz' as PaymentMethod, label: 'Nagad', icon: '💚', sub: 'via SSLCommerz' },
  { id: 'sslcommerz' as PaymentMethod, label: 'Rocket', icon: '🚀', sub: 'via SSLCommerz' },
  { id: 'sslcommerz' as PaymentMethod, label: 'Visa/MC', icon: '💳', sub: 'via SSLCommerz' },
  { id: 'stripe' as PaymentMethod,     label: 'Int\'l Card', icon: '🌐', sub: 'Stripe' },
];

export default function ShopPage() {
  const [selectedPack, setSelectedPack] = useState<PackType>('bundle15');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('sslcommerz');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pack = PACKS.find((p) => p.id === selectedPack)!;

  async function handleBuy() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/payment/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pack: selectedPack, method: selectedMethod }),
      });
      const data = await res.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        setError(data.error ?? 'Payment initiation failed');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto w-full">

      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-4 border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <Link href="/" className="p-1 rounded-lg text-slate-500">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="font-bold text-slate-800 text-lg">Buy Plays</h1>
      </header>

      <div className="flex-1 px-4 py-5 space-y-5">

        {/* Notice */}
        <div className="rounded-xl px-4 py-3 text-sm text-amber-800 bg-amber-50 border border-amber-200">
          <strong>Note:</strong> Extra plays are for practice. Only your <strong>first solve of the day</strong> counts for the leaderboard ranking.
        </div>

        {/* Pack selection */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Choose a Pack</p>
          <div className="space-y-2">
            {PACKS.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedPack(p.id)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left transition-all"
                style={{
                  borderColor: selectedPack === p.id ? '#5FB3B3' : '#E2E8F0',
                  background: selectedPack === p.id ? '#F0FDFA' : 'white',
                  boxShadow: selectedPack === p.id ? '0 0 0 1px #5FB3B3' : 'none',
                }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">{p.label}</span>
                    {p.popular && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-700">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.plays === 'unlimited' ? 'Unlimited plays all day' : `${p.plays} extra play${Number(p.plays) > 1 ? 's' : ''}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-slate-900">৳{p.priceBdt}</p>
                  <p className="text-xs text-slate-400">${p.priceUsd.toFixed(2)} USD</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Payment method */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Pay With</p>
          <div className="grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((m, i) => (
              <button
                key={i}
                onClick={() => setSelectedMethod(m.id)}
                className="flex flex-col items-center py-3 px-2 rounded-xl border transition-all text-center"
                style={{
                  borderColor: selectedMethod === m.id ? '#5FB3B3' : '#E2E8F0',
                  background: selectedMethod === m.id ? '#F0FDFA' : 'white',
                }}
              >
                <span className="text-2xl">{m.icon}</span>
                <span className="text-xs font-semibold text-slate-700 mt-1">{m.label}</span>
                <span className="text-[10px] text-slate-400">{m.sub}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</p>
        )}
      </div>

      {/* Sticky CTA */}
      <div className="sticky bottom-0 px-4 pb-8 pt-4 bg-white/90 backdrop-blur-sm border-t border-slate-100">
        <button
          onClick={handleBuy}
          disabled={loading}
          className="w-full py-4 rounded-xl text-white font-black text-base disabled:opacity-60 transition-all active:scale-98"
          style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}
        >
          {loading
            ? 'Redirecting to payment…'
            : `Pay ৳${pack.priceBdt} · ${pack.label}`}
        </button>
        <p className="text-center text-xs text-slate-400 mt-2">
          Payments are secure and processed by SSLCommerz / Stripe.
        </p>
      </div>
    </div>
  );
}
