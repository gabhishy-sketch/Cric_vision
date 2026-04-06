'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Activity, Eye, EyeOff, Loader2, Phone } from 'lucide-react';
import { authAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';

const schema = z.object({
  full_name:     z.string().min(2, 'Full name required'),
  username:      z.string().min(3, 'Username must be at least 3 characters'),
  phone:         z.string().min(7, 'Phone number required'),
  email:         z.string().email('Invalid email').optional().or(z.literal('')),
  city:          z.string().optional(),
  age:           z.string().optional(),
  player_role:   z.enum(['batsman', 'bowler', 'all_rounder', 'wicket_keeper']),
  password:      z.string().min(8, 'Password must be at least 8 characters'),
});

type FormData = z.infer<typeof schema>;

const playerRoles = [
  { value: 'batsman',       label: '🏏 Batsman',       desc: 'Specialist batter' },
  { value: 'bowler',        label: '⚡ Bowler',         desc: 'Specialist bowler' },
  { value: 'all_rounder',   label: '🌟 All-Rounder',   desc: 'Bat & Bowl' },
  { value: 'wicket_keeper', label: '🥊 Wicket Keeper', desc: 'Keeper batter' },
];

export default function SignupPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { player_role: 'all_rounder' },
  });

  const selectedRole = watch('player_role');

  const onSubmit = async (data: FormData) => {
    try {
      setError('');
      const payload = {
        ...data,
        email: data.email || undefined,   // send null if empty
        age:   data.age ? parseInt(data.age) : undefined,
      };
      const res = await authAPI.signup(payload);
      // Show ghost link message if matched
      if (res.data.ghost_linked) {
        // brief toast — handled by redirect
      }
      const meRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${res.data.access_token}` },
      });
      const user = await meRes.json();
      setAuth(res.data.access_token, user);
      router.push('/dashboard');
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Registration failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen pt-16 flex items-center justify-center px-4 py-8">
      <div className="absolute inset-0 bg-cricket-hero opacity-60" />
      <div className="absolute top-1/3 right-1/3 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-lg"
      >
        <div className="glass-card p-8 border border-white/8">
          <div className="flex items-center gap-2 justify-center mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-brand-500 to-gold-500 rounded-xl flex items-center justify-center shadow-glow-green">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-black gradient-text">CricVision</span>
          </div>
          <h1 className="text-2xl font-bold text-center mb-1">Create Your Account</h1>
          <p className="text-gray-500 text-center text-sm mb-6">Join thousands of cricket players & analysts</p>

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Player role selection */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">I am a...</label>
              <div className="grid grid-cols-2 gap-2">
                {playerRoles.map(({ value, label, desc }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setValue('player_role', value as any)}
                    className={`p-3 rounded-xl border text-left transition-all duration-200 ${
                      selectedRole === value
                        ? 'border-brand-500 bg-brand-500/10 text-white'
                        : 'border-dark-border text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <div className="font-medium text-sm">{label}</div>
                    <div className="text-xs text-gray-500">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Full Name *</label>
                <input
                  {...register('full_name')}
                  placeholder="Virat Kohli"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
                />
                {errors.full_name && <p className="text-red-400 text-xs mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Username *</label>
                <input
                  {...register('username')}
                  placeholder="virat_18"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
                />
                {errors.username && <p className="text-red-400 text-xs mt-1">{errors.username.message}</p>}
              </div>
            </div>

            {/* Phone — primary identifier for ghost player linking */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Phone Number * <span className="text-gray-600 text-xs">(used to link your match history)</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  {...register('phone')}
                  type="tel"
                  placeholder="+91 98765 43210"
                  className="w-full pl-10 pr-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
              {errors.phone && <p className="text-red-400 text-xs mt-1">{errors.phone.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">
                Email <span className="text-gray-600 text-xs">(optional)</span>
              </label>
              <input
                {...register('email')}
                type="email"
                placeholder="you@email.com"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
              />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">City</label>
                <input
                  {...register('city')}
                  placeholder="Mumbai"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Age</label>
                <input
                  {...register('age')}
                  type="number"
                  placeholder="25"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Password *</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 characters"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition pr-12"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-bold rounded-xl transition btn-glow flex items-center justify-center gap-2"
            >
              {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" />Creating Account...</> : 'Create Account'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <p className="text-gray-500 text-sm">
              Already have an account?{' '}
              <Link href="/login" className="text-brand-400 hover:text-brand-300 font-medium transition">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
