'use client';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Edit3 } from 'lucide-react';

export default function EditMatchPage() {
  const params = useParams();
  const matchId = Number(params.id);

  return (
    <div className="min-h-screen pt-20 px-4 max-w-2xl mx-auto pb-10">
      <div className="flex items-center gap-4 mb-6">
        <Link href={`/matches/${matchId}`} className="p-2 bg-dark-card border border-dark-border rounded-xl text-gray-400 hover:text-white">
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Edit3 className="w-6 h-6 text-brand-500" /> Edit Match
          </h1>
          <p className="text-sm text-gray-500">Modify details for match #{matchId}</p>
        </div>
      </div>

      <div className="glass-card border border-dark-border p-8 rounded-2xl text-center">
         <h2 className="text-xl font-bold text-white mb-2">Editor under construction</h2>
         <p className="text-gray-400 mb-6 font-medium">This page is a placeholder for administrative match parameter controls. Fully fledged settings UI is coming soon.</p>
         <Link href={`/matches/${matchId}`} className="px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl transition shadow-[0_4px_15px_rgba(255,51,102,0.3)] inline-flex">
           Return to Match
         </Link>
      </div>
    </div>
  );
}
