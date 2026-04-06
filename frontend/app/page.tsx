'use client';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  Activity, BarChart3, Bot, Trophy, Zap, Shield,
  Users, TrendingUp, Target, ChevronRight, Star, ArrowRight
} from 'lucide-react';

const stats = [
  { label: 'Matches Recorded', value: '50K+', icon: Activity },
  { label: 'Active Players', value: '200K+', icon: Users },
  { label: 'Tournaments', value: '5K+', icon: Trophy },
  { label: 'AI Predictions', value: '99%', icon: Bot },
];

const features = [
  {
    icon: Activity,
    title: 'Ball-by-Ball Scoring',
    desc: 'Record every delivery with instant WebSocket updates. Live scoreboard synced across all viewers.',
    color: 'from-green-500/20 to-emerald-500/10',
    border: 'border-green-500/20',
  },
  {
    icon: BarChart3,
    title: 'Advanced Analytics',
    desc: 'Phase analysis, partnership tracking, career graphs, and team performance dashboards.',
    color: 'from-blue-500/20 to-cyan-500/10',
    border: 'border-blue-500/20',
  },
  {
    icon: Bot,
    title: 'AI Powered Insights',
    desc: 'Win probability engine, player classification, performance predictions, and captain assistant.',
    color: 'from-purple-500/20 to-violet-500/10',
    border: 'border-purple-500/20',
  },
  {
    icon: Trophy,
    title: 'Tournament Management',
    desc: 'Create leagues, generate fixtures, auto-calculate points tables with NRR, Orange & Purple caps.',
    color: 'from-amber-500/20 to-orange-500/10',
    border: 'border-amber-500/20',
  },
  {
    icon: TrendingUp,
    title: 'Player Rankings',
    desc: 'Smart composite ranking algorithm weighing batting, bowling, and match impact scores.',
    color: 'from-rose-500/20 to-pink-500/10',
    border: 'border-rose-500/20',
  },
  {
    icon: Shield,
    title: 'Secure & Scalable',
    desc: 'JWT auth, PostgreSQL + Redis, Docker deployment. Built to handle thousands of concurrent matches.',
    color: 'from-teal-500/20 to-cyan-500/10',
    border: 'border-teal-500/20',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 },
};

export default function HomePage() {
  return (
    <div className="min-h-screen pt-16">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-cricket-hero" />
        <div className="absolute inset-0 bg-gradient-radial from-brand-500/10 via-transparent to-transparent" />
        {/* Animated orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-500/5 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-500/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />

        <div className="relative z-10 max-w-7xl mx-auto px-4 py-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 text-brand-400 text-sm font-medium mb-6">
              <Zap className="w-3.5 h-3.5" />
              Powered by AI & Machine Learning
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-5xl md:text-7xl font-black mb-6 leading-tight"
          >
            Cricket Analytics
            <br />
            <span className="gradient-text">Reimagined with AI</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="text-xl text-gray-400 max-w-3xl mx-auto mb-10 leading-relaxed"
          >
            Professional cricket scoring, AI-powered analytics, real-time WebSocket scoring,
            and tournament management — all in one premium platform. Used by thousands of players worldwide.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4 justify-center items-center"
          >
            <Link
              href="/signup"
              className="group flex items-center gap-2 px-8 py-4 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-lg transition-all duration-300 btn-glow shadow-glow-green"
            >
              Start Scoring Free
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              href="/matches"
              className="flex items-center gap-2 px-8 py-4 border border-white/10 hover:border-brand-500/50 text-gray-300 hover:text-white font-medium rounded-xl text-lg transition-all duration-300 hover:bg-white/5"
            >
              View Live Matches
            </Link>
          </motion.div>

          {/* Stats counter */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-20 max-w-4xl mx-auto"
          >
            {stats.map(({ label, value, icon: Icon }, i) => (
              <div key={i} className="glass-card p-5 text-center stat-card">
                <Icon className="w-6 h-6 text-brand-400 mx-auto mb-2" />
                <div className="text-3xl font-black gradient-text mb-1">{value}</div>
                <div className="text-gray-500 text-sm">{label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 px-4 max-w-7xl mx-auto">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-100px' }}
        >
          <motion.div variants={itemVariants} className="text-center mb-16">
            <h2 className="text-4xl font-black mb-4">
              Everything You Need to
              <span className="gradient-text"> Dominate Cricket</span>
            </h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              From grassroots tournaments to professional leagues. CricVision scales with your cricket community.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map(({ icon: Icon, title, desc, color, border }, i) => (
              <motion.div
                key={i}
                variants={itemVariants}
                className={`animated-border glass-card p-6 border ${border} stat-card`}
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-4`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold mb-2 text-white">{title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass-card p-12 text-center border border-brand-500/20 relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-radial from-brand-500/5 to-transparent" />
          <div className="relative z-10">
            <Star className="w-10 h-10 text-gold-500 mx-auto mb-4" />
            <h2 className="text-4xl font-black mb-4 text-white">Ready to Level Up Your Game?</h2>
            <p className="text-gray-400 mb-8 text-lg">
              Join thousands of players tracking their stats and improving with AI insights.
            </p>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-10 py-4 bg-gradient-to-r from-brand-500 to-emerald-600 text-white font-bold rounded-xl text-lg hover:shadow-glow-green transition-all duration-300"
            >
              Create Free Account
              <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-dark-border py-10 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-brand-500 rounded flex items-center justify-center">
              <Activity className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold gradient-text">CricVision</span>
          </div>
          <p className="text-gray-500 text-sm">© 2024 CricVision. AI Powered Cricket Analytics Platform.</p>
          <div className="flex gap-4 text-sm text-gray-500">
            <Link href="/matches" className="hover:text-white transition">Matches</Link>
            <Link href="/tournaments" className="hover:text-white transition">Tournaments</Link>
            <Link href="/analytics" className="hover:text-white transition">Analytics</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
