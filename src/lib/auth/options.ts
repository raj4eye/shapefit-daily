/**
 * NextAuth configuration.
 * Supports: Google OAuth, Phone-OTP (custom credentials), Guest (device fingerprint)
 */

import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import { prisma } from '@/lib/db/prisma';

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),

  session: { strategy: 'jwt' },

  providers: [
    // ── Google OAuth ────────────────────────────────────────────────────────
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    // ── Phone + OTP ─────────────────────────────────────────────────────────
    CredentialsProvider({
      id: 'phone-otp',
      name: 'Phone OTP',
      credentials: {
        phone: { label: 'Phone', type: 'tel' },
        otp:   { label: 'OTP',   type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.otp) return null;

        // Find valid, unused OTP
        const record = await prisma.otpCode.findFirst({
          where: {
            phone: credentials.phone,
            code: credentials.otp,
            used: false,
            expiresAt: { gt: new Date() },
          },
        });

        if (!record) return null;

        // Mark OTP as used
        await prisma.otpCode.update({
          where: { id: record.id },
          data: { used: true },
        });

        // Upsert user
        const user = await prisma.user.upsert({
          where: { phone: credentials.phone },
          create: { phone: credentials.phone, playsRemaining: 1, hintsRemaining: 1 },
          update: {},
        });

        return { id: user.id, name: user.name, email: user.email };
      },
    }),

    // ── Guest (fingerprint) ─────────────────────────────────────────────────
    CredentialsProvider({
      id: 'guest',
      name: 'Guest',
      credentials: {
        fingerprint: { label: 'Device fingerprint', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.fingerprint) return null;

        const user = await prisma.user.upsert({
          where: { fingerprint: credentials.fingerprint },
          create: {
            fingerprint: credentials.fingerprint,
            isGuest: true,
            playsRemaining: 1,
            hintsRemaining: 1,
          },
          update: {},
        });

        return { id: user.id, name: 'Guest', email: null };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
      }
      return token;
    },

    async session({ session, token }) {
      if (token?.userId) {
        (session.user as { id?: string }).id = token.userId as string;
      }
      return session;
    },
  },

  pages: {
    signIn: '/auth/signin',
    error:  '/auth/error',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Daily play reset helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Resets playsRemaining and hintsRemaining if the last reset was on a different
 * calendar day (Asia/Dhaka). Should be called before any play-count check.
 */
export async function ensureDailyReset(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { lastPlayResetAt: true },
  });
  if (!user) return;

  const dhaka = new Intl.DateTimeFormat('en-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const lastResetDay = dhaka.format(user.lastPlayResetAt);
  const todayDay = dhaka.format(new Date());

  if (lastResetDay !== todayDay) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        playsRemaining:  1,
        hintsRemaining:  1,
        lastPlayResetAt: new Date(),
      },
    });
  }
}
