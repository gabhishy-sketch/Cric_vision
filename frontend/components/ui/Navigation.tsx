'use client';
import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity, BarChart3, Trophy, Users, Swords, Home,
  LogOut, LogIn, Menu, X, Bot, Shield, UserCircle2
} from 'lucide-react';
import { useAuthStore } from '@/hooks/useAuth';

const navLinks = [
  { href: '/',           label: 'Home',       icon: Home,        authOnly: false },
  { href: '/my-cricket', label: 'My Cricket', icon: UserCircle2, authOnly: true  },
  { href: '/matches',    label: 'Matches',    icon: Swords,      authOnly: false },
  { href: '/tournaments',label: 'Tournaments',icon: Trophy,      authOnly: false },
  { href: '/players',    label: 'Players',    icon: Users,       authOnly: false },
  { href: '/analytics',  label: 'Analytics',  icon: BarChart3,   authOnly: false },
  { href: '/ai-insights',label: 'AI Insights',icon: Bot,         authOnly: false },
];

export default function Navigation() {
  const pathname = usePathname();
  const { isAuthenticated, user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-dark-card/90 backdrop-blur-xl border-b border-dark-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-gold-500 rounded-lg flex items-center justify-center shadow-glow-green">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg gradient-text">CricVision</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.filter(l => !l.authOnly || isAuthenticated).map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== '/' && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    active
                      ? 'text-brand-400 bg-brand-500/10'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              );
            })}
          </div>

          {/* Auth buttons */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link href="/dashboard" className="flex items-center gap-2 text-sm text-gray-300 hover:text-white transition">
                  <div className="w-7 h-7 bg-brand-500/20 rounded-full flex items-center justify-center text-brand-400 text-xs font-bold">
                    {user?.username?.[0]?.toUpperCase()}
                  </div>
                  <span>{user?.username}</span>
                </Link>
                {user?.role === 'admin' && (
                  <Link href="/admin" className="flex items-center gap-1 text-sm text-gold-400 hover:text-gold-300 transition">
                    <Shield className="w-4 h-4" />
                    Admin
                  </Link>
                )}
                <button
                  onClick={logout}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-400 hover:text-red-400 transition rounded-lg hover:bg-red-500/10"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-sm text-gray-400 hover:text-white transition px-3 py-1.5">
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="px-4 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium rounded-lg transition btn-glow"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 text-gray-400 hover:text-white"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-dark-border"
          >
            <div className="px-4 py-4 space-y-1 bg-dark-card">
              {navLinks.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-white/5 transition"
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              ))}
              <div className="pt-2 border-t border-dark-border flex gap-2">
                {isAuthenticated ? (
                  <button
                    onClick={() => { logout(); setMobileOpen(false); }}
                    className="flex-1 py-2 text-sm text-red-400 bg-red-500/10 rounded-lg"
                  >
                    Logout
                  </button>
                ) : (
                  <>
                    <Link href="/login" className="flex-1 py-2 text-sm text-center text-gray-300 border border-dark-border rounded-lg">
                      Login
                    </Link>
                    <Link href="/signup" className="flex-1 py-2 text-sm text-center bg-brand-500 text-white rounded-lg font-medium">
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
