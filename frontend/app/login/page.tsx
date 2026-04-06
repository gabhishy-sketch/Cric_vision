'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Activity, Eye, EyeOff, Loader2 } from 'lucide-react';
import { authAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';

const schema = z.object({
  // 'identifier' accepts username OR phone — backend handles both
  identifier: z.string().min(3, 'Enter your username or phone number'),
  password:   z.string().min(6, 'Password must be at least 6 characters'),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      setError('');
      const res = await authAPI.login({ identifier: data.identifier, password: data.password });
      const d = res.data;

      // Build a minimal user object directly from the login response.
      // DO NOT await /me here — it can hang and causes infinite loading.
      const user = {
        id:           d.user_id,
        username:     d.username,
        email:        '',
        full_name:    d.username,
        role:         d.role || 'player',
        player_id:    d.player_id,
      };

      // Store token + user immediately
      localStorage.setItem('cricvision_token', d.access_token);
      localStorage.setItem('user_id',  String(d.user_id));
      localStorage.setItem('username', d.username);
      setAuth(d.access_token, user);

      // Redirect first — don't block on anything else
      router.push('/');

      // Refresh full profile in background (non-blocking)
      authAPI.me()
        .then(me => setAuth(d.access_token, me.data))
        .catch(() => {});
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Invalid credentials. Please check and try again.');
    }
  };

  return (
    <div className="min-h-screen pt-16 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-cricket-hero opacity-60" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-brand-500/5 rounded-full blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="glass-card p-8 border border-white/8">
          {/* Logo */}
          <div className="flex items-center gap-2 justify-center mb-8">
            <div className="w-10 h-10 bg-gradient-to-br from-brand-500 to-gold-500 rounded-xl flex items-center justify-center shadow-glow-green">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-black gradient-text">CricVision</span>
          </div>

          <h1 className="text-2xl font-bold text-center mb-2">Welcome back</h1>
          <p className="text-gray-500 text-center text-sm mb-8">Login with your username or phone number</p>

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Username or Phone</label>
              <input
                {...register('identifier')}
                placeholder="Enter username or phone number"
                className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 transition"
              />
              {errors.identifier && <p className="text-red-400 text-xs mt-1">{errors.identifier.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Password</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 transition pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-bold rounded-xl transition-all duration-300 btn-glow flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" />Logging in...</> : 'Login'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm">
              Don&apos;t have an account?{' '}
              <Link href="/signup" className="text-brand-400 hover:text-brand-300 font-medium transition">
                Sign up free
              </Link>
            </p>
          </div>

          {/* Demo credentials */}
          <div className="mt-4 p-3 bg-gold-500/5 border border-gold-500/15 rounded-lg">
            <p className="text-gold-400 text-xs font-medium text-center">Demo: admin / Admin@123</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
