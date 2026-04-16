/**
 * POST /api/auth/send-otp
 * Generates a 6-digit OTP and sends it via SMS.
 * Uses SSLWireless SMS API (Bangladesh) or Twilio as fallback.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

function generateOTP(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendSMS(phone: string, message: string): Promise<boolean> {
  // SSLWireless (primary for Bangladesh)
  if (process.env.SSLWIRELESS_API_TOKEN) {
    try {
      const res = await fetch('https://sms.sslwireless.com/pushapi/dynamic/server.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_token: process.env.SSLWIRELESS_API_TOKEN,
          sid:       process.env.SSLWIRELESS_SID,
          smstext:   message,
          csmsid:    `otp_${Date.now()}`,
          num:       phone,
        }),
      });
      if (res.ok) return true;
    } catch {
      // fall through to Twilio
    }
  }

  // Twilio fallback
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
    ).toString('base64');
    const body = new URLSearchParams({
      From: process.env.TWILIO_FROM_NUMBER!,
      To:   phone,
      Body: message,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      { method: 'POST', headers: { Authorization: `Basic ${auth}` }, body },
    );
    return res.ok;
  }

  // Dev mode — log to console
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DEV] OTP for ${phone}: ${message}`);
    return true;
  }

  return false;
}

export async function POST(req: NextRequest) {
  const { phone } = await req.json();

  if (!phone || !/^\+?[1-9]\d{6,14}$/.test(phone.replace(/\s/g, ''))) {
    return NextResponse.json({ error: 'Invalid phone number' }, { status: 400 });
  }

  const code = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  // Store OTP
  await prisma.otpCode.create({
    data: { phone, code, expiresAt },
  });

  // Send SMS
  const sent = await sendSMS(
    phone,
    `Your ShapeFit Daily code: ${code}. Expires in 10 minutes.`,
  );

  if (!sent) {
    return NextResponse.json({ error: 'Failed to send OTP' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
