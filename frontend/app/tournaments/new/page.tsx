'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Trophy, Loader2 } from 'lucide-react';
import { tournamentsAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';
import Link from 'next/link';

const schema = z.object({
  name: z.string().min(3, 'Tournament name must be at least 3 characters'),
  format: z.enum(['league', 'knockout', 'mixed']),
  overs_per_match: z.string().default('20'),
  venue: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  prize_pool: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewTournamentPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { format: 'league', overs_per_match: '20' },
  });

  const onSubmit = async (data: FormData) => {
    try {
      const payload = {
        ...data,
        overs_per_match: Number(data.overs_per_match),
        start_date: data.start_date ? new Date(data.start_date).toISOString() : undefined,
        end_date: data.end_date ? new Date(data.end_date).toISOString() : undefined,
      };
      const res = await tournamentsAPI.createTournament(payload);
      router.push(`/tournaments/${res.data.tournament_id}`);
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Failed to create tournament');
    }
  };

  return (
    <div className="min-h-screen pt-20 px-4 max-w-2xl mx-auto pb-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="glass-card border border-dark-border p-8 rounded-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gold-500/20 rounded-xl flex items-center justify-center">
              <Trophy className="w-5 h-5 text-gold-400" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">Create Tournament</h1>
              <p className="text-gray-500 text-sm">Set up your league or knockout bracket</p>
            </div>
          </div>

          {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Tournament Name *</label>
              <input
                {...register('name')}
                placeholder="e.g. Premier Cricket League 2024"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-gold-500 transition"
              />
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Format</label>
                <select
                  {...register('format')}
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-gold-500 transition"
                >
                  <option value="league">🏆 Round Robin League</option>
                  <option value="knockout">⚡ Knockout</option>
                  <option value="mixed">🔀 Mixed (League + Knockout)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Overs Per Match</label>
                <select
                  {...register('overs_per_match')}
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-gold-500 transition"
                >
                  {[5, 10, 15, 20, 25, 30, 40, 50].map(o => <option key={o} value={o}>{o} overs</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Venue</label>
              <input
                {...register('venue')}
                placeholder="e.g. National Cricket Stadium"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-gold-500 transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Start Date</label>
                <input
                  {...register('start_date')}
                  type="date"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-gold-500 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">End Date</label>
                <input
                  {...register('end_date')}
                  type="date"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-gold-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Prize Pool</label>
              <input
                {...register('prize_pool')}
                placeholder="e.g. ₹50,000 or Trophy"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-gold-500 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Description</label>
              <textarea
                {...register('description')}
                rows={3}
                placeholder="Brief description of the tournament..."
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-gold-500 transition resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-gold-500 hover:bg-gold-600 disabled:opacity-50 text-black font-bold rounded-xl transition flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Creating...</>
              ) : (
                '🏆 Create Tournament'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
