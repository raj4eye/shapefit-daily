import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ShapeFit Daily',
  description: 'The daily grid-packing puzzle. Solve it faster than everyone.',
};

/**
 * Game layout — mobile-first, no sidebar.
 * Max width 480px, centered, safe-area-aware for notched phones.
 */
export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'linear-gradient(160deg, #F0FDFA 0%, #F8FAFC 100%)' }}
    >
      {children}
    </div>
  );
}
