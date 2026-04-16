import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    template: '%s | ShapeFit Daily',
    default: 'ShapeFit Daily',
  },
  description: 'The daily grid-packing puzzle game. Solve it faster than everyone.',
  manifest: '/manifest.json',
  themeColor: '#5FB3B3',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ShapeFit Daily',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
