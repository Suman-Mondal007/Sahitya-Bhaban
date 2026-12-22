import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import suvoPhoto from '../pages/suvo.jpeg';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Mail,
  MapPin,
  Phone,
  Quote,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Badge, Button, GlassCard, Logo, Navbar } from '../components/ui';
import AuthModal from '../components/auth/AuthModal';
import { teacherProfile } from '../config/teacherProfile';
import PublicTestimonialsBlock from '../components/landing/PublicTestimonialsBlock';
import { useAuth } from '../context/AuthContext';

const HIGHLIGHT_ICONS = {
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  TrendingUp,
};

const VIEWPORT_CONFIG = { once: true, amount: 'some' };
const EASE_OUT = [0.22, 1, 0.36, 1];

export default function LandingPage() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const handleStartLearning = () => {
    if (isAuthenticated) {
      navigate(role === 'teacher' ? '/teacher' : '/student');
      return;
    }
    setAuthModalOpen(true);
  };

  const navLinks = [
    { label: 'Highlights', href: '#highlights' },
    { label: 'About Teacher', href: '#about' },
    { label: 'Why Us', href: '#why-us' },
    { label: 'Contact', href: '#contact' },
  ];

  const fadeUp = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: VIEWPORT_CONFIG,
          transition: { duration: 0.45, delay, ease: EASE_OUT },
        };

  return (
    <div className="flex min-h-screen flex-col selection:bg-blue-200/70 selection:text-blue-950">
      <Navbar
        links={navLinks}
        rightActions={
          <Button
            onClick={handleStartLearning}
            icon={ArrowRight}
            iconPosition="right"
            size="md"
            className="group transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
          >
            {isAuthenticated ? 'Open Portal' : 'Start Learning'}
          </Button>
        }
      />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="space-y-6 lg:col-span-7"
            >
              <Badge
                variant="primary"
                icon={Sparkles}
                className="px-3.5 py-1.5 text-xs shadow-sm transition-transform duration-200 hover:scale-[1.02]"
              >
                {teacherProfile.classesCovered} &middot; {teacherProfile.boardsSupported}
              </Badge>

              <h1 className="font-serif text-3xl font-bold leading-[1.14] tracking-tight text-slate-800 sm:text-5xl lg:text-[54px]">
                {teacherProfile.heroHeadline}
              </h1>

              <blockquote className="glass-card group rounded-2xl border-l-4 border-l-blue-500 px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-l-blue-600 hover:shadow-md">
                <p className="font-serif text-base italic leading-relaxed text-slate-700 sm:text-lg">
                  {teacherProfile.heroQuote}
                </p>
                <footer className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600">
                  — {teacherProfile.heroQuoteAuthor}
                </footer>
              </blockquote>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {teacherProfile.heroTagline}
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                <Button
                  size="lg"
                  onClick={handleStartLearning}
                  icon={ArrowRight}
                  iconPosition="right"
                  className="group shadow-md shadow-blue-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/25 sm:px-8"
                >
                  {isAuthenticated ? 'Go to Dashboard' : 'Start Learning'}
                </Button>
                <a
                  href="#about"
                  className="inline-flex rounded-xl transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Button variant="secondary" size="lg" fullWidth>
                    Meet {teacherProfile.name}
                  </Button>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-500 sm:text-sm">
                <span className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]" />
                  Small Personal Batches
                </span>
                <span className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-700">
                  <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.65)]" />
                  Weekly Doubt Clearing
                </span>
                <span className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-700">
                  <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.65)]" />
                  Parent Progress Updates
                </span>
              </div>
            </motion.div>

            {/* Right Teacher Portrait */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT }}
              className="lg:col-span-5"
            >
              <div className="group relative mx-auto max-w-sm lg:max-w-none">
                <div
                  className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-blue-400/30 via-sky-300/25 to-indigo-400/30 blur-2xl transition-all duration-500 group-hover:-inset-5 group-hover:from-blue-500/40 group-hover:to-indigo-500/40"
                  aria-hidden="true"
                />
                <GlassCard
                  strong
                  rounded="3xl"
                  padding="p-3 sm:p-4"
                  className="relative transition-transform duration-300 group-hover:-translate-y-1"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-blue-50 to-sky-100">
                    {!imageFailed ? (
                      <img
                        src={suvoPhoto}
                        alt={`${teacherProfile.name} — ${teacherProfile.honorific}`}
                        onError={() => setImageFailed(true)}
                        className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg">
                          <BookOpen className="h-10 w-10" />
                        </div>
                        <p className="mt-4 font-serif text-xl font-bold text-slate-800">
                          {teacherProfile.name}
                        </p>
                        <p className="text-sm text-blue-600">{teacherProfile.honorific}</p>
                      </div>
                    )}

                    {/* Floating Glass Pill */}
                    <div className="glass-card-strong absolute bottom-3 left-3 right-3 rounded-2xl px-4 py-3 transition-all duration-300 group-hover:bottom-3.5 group-hover:shadow-lg">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {teacherProfile.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {teacherProfile.honorific}
                          </p>
                        </div>
                        <Badge variant="primary" className="shrink-0">
                          {teacherProfile.experienceYears}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </div>
            </motion.div>
          </div>
        </section>

        {/* HIGHLIGHTS STRIP */}
        <section id="highlights" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {teacherProfile.highlights.map((item, idx) => {
              const Icon = HIGHLIGHT_ICONS[item.iconName] || Sparkles;
              return (
                <motion.div
                  key={item.title}
                  {...fadeUp(idx * 0.07)}
                  whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                >
                  <GlassCard
                    hover
                    className="group h-full transition-shadow duration-300 hover:shadow-lg hover:shadow-blue-900/5"
                  >
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/15 to-sky-400/20 text-blue-600 ring-1 ring-blue-200/70 transition-all duration-300 group-hover:-rotate-3 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-bold text-slate-800 transition-colors group-hover:text-blue-700">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ABOUT THE TEACHER */}
        <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <motion.div {...fadeUp(0)}>
            <GlassCard
              strong
              rounded="3xl"
              padding="p-6 sm:p-10 lg:p-12"
              className="transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/5"
            >
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="space-y-4 lg:col-span-5">
                  <Badge variant="indigo" icon={Award}>
                    About Your Mentor
                  </Badge>
                  <h2 className="font-serif text-3xl font-bold text-slate-800 sm:text-4xl">
                    {teacherProfile.name}
                  </h2>
                  <p className="text-sm font-semibold text-blue-600">
                    {teacherProfile.qualifications}
                  </p>

                  <div className="pt-2">
                    <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Subjects Taught
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {teacherProfile.subjects.map((subject) => (
                        <Badge
                          key={subject}
                          variant="sky"
                          className="transition-transform duration-200 hover:-translate-y-0.5"
                        >
                          {subject}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-5 lg:col-span-7">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                      Introduction
                    </h3>
                    <p className="mt-2 text-base leading-relaxed text-slate-700">
                      {teacherProfile.aboutSummary}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5 transition-colors duration-200 hover:bg-blue-50/90">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-blue-700">
                      Teaching Philosophy
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                      {teacherProfile.philosophy}
                    </p>
                  </div>

                  <div className="pt-1">
                    <Button
                      onClick={handleStartLearning}
                      icon={ArrowRight}
                      iconPosition="right"
                      className="transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      {isAuthenticated ? 'Go to Your Portal' : 'Apply for Admission'}
                    </Button>
                  </div>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </section>

        {/* WHY SAHITYA BHAVAN & TESTIMONIALS */}
        <section id="why-us" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <motion.div {...fadeUp(0)} className="mx-auto mb-10 max-w-2xl text-center">
            <Badge variant="primary" className="mb-3">
              Trusted by Parents &amp; Students
            </Badge>
            <h2 className="font-serif text-3xl font-bold text-slate-800 sm:text-4xl">
              Why Families Choose Sahitya Bhavan
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Calm guidance, disciplined writing practice, and genuine care for every learner from
              Class 1 to Class 12.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {teacherProfile.whySahityaBhavan.map((item, idx) => (
              <motion.div
                key={item.author}
                {...fadeUp(idx * 0.08)}
                whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              >
                <GlassCard
                  hover
                  className="group flex h-full flex-col justify-between transition-shadow duration-300 hover:shadow-lg hover:shadow-blue-900/5"
                >
                  <div>
                    <Quote
                      className="mb-3 h-7 w-7 text-blue-400/80 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:text-blue-500"
                      aria-hidden="true"
                    />
                    <p className="text-sm leading-relaxed text-slate-700 sm:text-[15px]">
                      “{item.quote}”
                    </p>
                  </div>
                  <div className="mt-5 border-t border-slate-200/70 pt-4">
                    <p className="text-sm font-bold text-slate-800">{item.author}</p>
                    <p className="text-xs font-medium text-blue-600">{item.meta}</p>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>

          <PublicTestimonialsBlock />
        </section>

        {/* BOTTOM CTA */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <motion.div {...fadeUp(0)}>
            <GlassCard
              strong
              rounded="3xl"
              className="relative overflow-hidden border-white/20 bg-gradient-to-br from-blue-600/95 via-blue-700/95 to-indigo-700/95 p-8 text-white transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/20 sm:p-12"
            >
              <div
                className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-2">
                  <h2 className="font-serif text-2xl font-bold sm:text-3xl">
                    Ready to begin a calmer, clearer learning journey?
                  </h2>
                  <p className="text-sm text-blue-100 sm:text-base">
                    Create your student profile in minutes or sign in to access your Sahitya Bhavan
                    portal.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleStartLearning}
                  icon={ArrowRight}
                  iconPosition="right"
                  className="shrink-0 bg-white text-blue-700 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-50 hover:shadow-lg"
                >
                  {isAuthenticated ? 'Go to Portal' : 'Start Learning Now'}
                </Button>
              </div>
            </GlassCard>
          </motion.div>
        </section>
      </main>

      {/* FOOTER */}
      <footer
        id="contact"
        className="mt-auto border-t border-white/60 bg-white/55 backdrop-blur-xl"
      >
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <Logo />
              <p className="max-w-xs text-sm leading-relaxed text-slate-600">
                Personalised, concept-first tutoring for Class 1 to Class 12 students.
              </p>
            </div>

            <div className="space-y-2.5 text-sm text-slate-600">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Contact Details
              </h3>
              <a
                href={`tel:${teacherProfile.contact.phone.replace(/\s+/g, '')}`}
                className="flex items-center gap-2 transition-colors hover:text-blue-700"
              >
                <Phone className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <span>{teacherProfile.contact.phone}</span>
              </a>
              <a
                href={`mailto:${teacherProfile.contact.email}`}
                className="flex items-center gap-2 transition-colors hover:text-blue-700"
              >
                <Mail className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <span>{teacherProfile.contact.email}</span>
              </a>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <span>{teacherProfile.contact.address}</span>
              </p>
            </div>

            <div className="space-y-2.5 text-sm text-slate-600">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Coaching Timings
              </h3>
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <span>{teacherProfile.contact.timings}</span>
              </p>
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleStartLearning}
                  className="transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {isAuthenticated ? 'Open Portal' : 'Student / Teacher Login'}
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200/70 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} Sahitya Bhavan. All rights reserved.</p>
            <p>Crafted for focused learning &middot; Classes 1 to 12</p>
          </div>
        </div>
      </footer>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}