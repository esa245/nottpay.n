import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Noto_Sans_Bengali, Poppins } from 'next/font/google';
import './globals.css';

const notoBengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-bengali',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NOTTPAY',
  description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
  applicationName: 'NOTTPAY',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'NOTTPAY',
  },
  icons: {
    icon: [
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/logo.png', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'NOTTPAY',
    description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NOTTPAY',
    description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#3500B8',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${notoBengali.variable} ${poppins.variable}`}>
      <body suppressHydrationWarning className="min-h-screen antialiased selection:bg-[var(--p)] selection:text-white select-none">
        <Script src="/chunk-guard.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
