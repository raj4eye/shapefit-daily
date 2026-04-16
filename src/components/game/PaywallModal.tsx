'use client';

/**
 * PaywallModal — shown when a free user tries to start a second play.
 * Lists available packs with prices in BDT and payment method selection.
 */

import React, { useState } from 'react';
import { PACKS } from '@/types/game';
import type { PackType, PaymentMethod } from '@/types/game';

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  onPurchase: (pack: PackType, method: PaymentMethod) => void;
}

const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: string }[] = [
  { id: 'sslcommerz', label: 'bKash / Nagad / Card', icon: '🏦' },
  { id: 'stripe',     label: 'International Card',   icon: '💳' },
];

export default function PaywallModal({ open, onClose, onPurchase }: PaywallModalProps) {
  const [selectedPack, setSelectedPack] = useState<PackType>('bundle5');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('sslcommerz');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const pack = PACKS.find((p) => p.id === selectedPack)!;

  async function handleBuy() {
    setLoading(true);
    onPurchase(selectedPack, selectedMethod);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm mx-4 mb-4 sm:mb-0 bg-white rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-800">Get More Plays</h2>
          <p className="text-sm text-slate-500 mt-1">
            Extra plays are for practice — only your <strong>first solve</strong> counts for the leaderboard.
          </p>
        </div>

        {/* Pack selector */}
        <div className="px-6 py-4 space-y-2">
          {PACKS.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedPack(p.id)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-left"
              style={{
                borderColor: selectedPack === p.id ? '#5FB3B3' : '#E2E8F0',
                background: selectedPack === p.id ? '#F0FDFA' : 'white',
              }}
            >
              <div>
                <span className="font-semibold text-slate-800 text-sm">{p.label}</span>
                {p.popular && (
                  <span className="ml-2 px-1.5 py-0.5 text-xs font-bold rounded bg-amber-100 text-amber-700">
                    Popular
                  </span>
                )}
                <p className="text-xs text-slate-500 mt-0.5">
                  {p.plays === 'unlimited' ? 'Unlimited plays today' : `${p.plays} play${p.plays > 1 ? 's' : ''}`}
                </p>
              </div>
              <div className="text-right">
                <span className="text-base font-bold text-slate-900">৳{p.priceBdt}</span>
                <p className="text-xs text-slate-400">${p.priceUsd.toFixed(2)}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Payment method */}
        <div className="px-6 pb-4">
          <p className="text-xs font-semibold text-slate-500 mb-2">PAY WITH</p>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMethod(m.id)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all text-sm"
                style={{
                  borderColor: selectedMethod === m.id ? '#5FB3B3' : '#E2E8F0',
                  background: selectedMethod === m.id ? '#F0FDFA' : 'white',
                }}
              >
                <span>{m.icon}</span>
                <span className="text-xs font-medium text-slate-700">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="px-6 pb-6">
          <button
            onClick={handleBuy}
            disabled={loading}
            className="w-full py-3.5 rounded-xl text-white font-bold text-sm transition-opacity disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #5FB3B3, #3B9B81)' }}
          >
            {loading ? 'Redirecting…' : `Pay ৳${pack.priceBdt} · ${pack.label}`}
          </button>
          <button
            onClick={onClose}
            className="w-full mt-2 py-2 text-sm text-slate-400 hover:text-slate-600"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
