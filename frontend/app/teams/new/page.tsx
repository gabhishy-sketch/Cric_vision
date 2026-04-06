'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Users, Loader2 } from 'lucide-react';
import { teamsAPI } from '@/services/api';

const schema = z.object({
  name:         z.string().min(2, 'Team name is required'),
  city:         z.string().min(2, 'City is required'),
  home_ground:  z.string().optional(),
  founded_year: z.string().optional(),
  description:  z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewTeamPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      const payload = {
        ...data,
        founded_year: data.founded_year ? parseInt(data.founded_year) : undefined,
      };
      const res = await teamsAPI.createTeam(payload);
      router.push(`/teams/${res.data.team_id}`);
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Failed to create team');
    }
  };

  return (
    <div className="min-h-screen pt-20 px-4 max-w-2xl mx-auto pb-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="glass-card border border-dark-border p-8 rounded-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">Create a Team</h1>
              <p className="text-gray-500 text-sm">Set up your cricket squad</p>
            </div>
          </div>

          {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Team Name *</label>
              <input
                {...register('name')}
                placeholder="e.g. Mumbai Warriors"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition"
              />
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">City</label>
                <input
                  {...register('city')}
                  placeholder="Mumbai"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Founded Year</label>
                <input
                  {...register('founded_year')}
                  type="number"
                  placeholder="2020"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Home Ground</label>
              <input
                {...register('home_ground')}
                placeholder="e.g. Wankhede Stadium"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Description</label>
              <textarea
                {...register('description')}
                rows={3}
                placeholder="About your team..."
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl transition btn-glow flex items-center justify-center gap-2"
            >
              {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" />Creating...</> : '👥 Create Team'}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
