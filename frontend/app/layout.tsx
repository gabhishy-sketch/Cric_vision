import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Navigation from '@/components/ui/Navigation';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CricVision – AI Powered Cricket Analytics & Scoring Platform',
  description: 'Professional cricket scoring, analytics, and AI-powered insights. Track matches ball-by-ball, analyze player performance, and manage tournaments.',
  keywords: 'cricket analytics, cricket scoring, T20 cricket, cricket statistics, AI cricket',
  openGraph: {
    title: 'CricVision – AI Cricket Analytics',
    description: 'Professional cricket scoring and AI analytics platform',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-dark text-white min-h-screen`}>
        <Navigation />
        <main className="min-h-screen">
          {children}
        </main>
      </body>
    </html>
  );
}
