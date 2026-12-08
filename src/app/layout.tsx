import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { MotionProvider } from '@/components/MotionProvider';
import './globals.css';

const cormorant = localFont({
  src: '../assets/fonts/cormorant-garamond-latin.woff2',
  weight: '300 700',
  variable: '--font-latin',
  display: 'swap',
});
const anton = localFont({
  src: '../assets/fonts/anton-latin.woff2',
  weight: '400',
  variable: '--font-hero',
  display: 'swap',
});
const japanese = localFont({
  src: '../assets/fonts/noto-sans-jp-subset.woff2',
  weight: '100 900',
  variable: '--font-japanese',
  display: 'swap',
});

const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://profile.cut-salon.jp';
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: '新井 一充 — Web実装・WordPress構築 | INTENT, IN MOTION.',
  description:
    '提供デザインから実装・WordPress構築・公開・保守まで。新井一充の制作実績と、触って確かめる実装デモをご紹介します。',
  alternates: { canonical: '/' },
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: '/',
    siteName: '新井 一充 — Portfolio',
    title: 'INTENT, IN MOTION. — 新井 一充',
    description: 'デザインの意図を、動くかたちへ。Web実装・WordPress構築・公開・保守。',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'INTENT, IN MOTION. 新井一充のポートフォリオ',
      },
    ],
  },
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f7f7f2' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ja"
      className={`${cormorant.variable} ${anton.variable} ${japanese.variable} document`}
    >
      <body className="document__body">
        <a className="skip-link" href="#main-content">
          本文へ移動
        </a>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
