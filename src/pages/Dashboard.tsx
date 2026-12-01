import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { StudyPlanWidget } from '@/components/StudyPlanWidget';
import { StudyPlanWizard } from '@/components/StudyPlanWizard';
import { TestWeekBanner } from '@/components/TestWeekBanner';
import { ParentBanner } from '@/components/ParentBanner';
import { MasteryDashboard } from '@/components/MasteryDashboard';
import { WeakAreasCard } from '@/components/WeakAreasCard';
import { StreakCounter } from '@/components/StreakCounter';
import { AchievementBadges } from '@/components/AchievementBadges';
import { WeeklyCalendar } from '@/components/WeeklyCalendar';
import { LedgeSays, ledgeLineForToday } from '@/components/LedgeSays';
import { supabase } from '@/integrations/supabase/client';
import type { Session } from '@supabase/supabase-js';
import { Calculator, ArrowRight, BookOpen, PlayCircle, Timer } from 'lucide-react';
import { logger } from '@/lib/logger';
import { localDateString } from '@/lib/localDate';

interface Profile {
  test_date?: string | null;
  onboarding_complete?: boolean | null;
  has_study_plan?: boolean | null;
  first_name?: string | null;
}

const TOOLS = [
  { to: '/lessons', icon: BookOpen, title: 'Lessons', note: 'Every skill on the ACT, with guided practice.' },
  { to: '/pacing-lab', icon: Timer, title: 'Pacing Lab', note: 'Short timed drills that build the move-on habit.' },
  { to: '/simulation', icon: PlayCircle, title: 'Practice tests', note: 'Full sections, real timing, Coach Mode optional.' },
  { to: '/calculator-lab', icon: Calculator, title: 'Calculator Lab', note: 'Shortcuts that save minutes on Math.' },
];

/** The study tools as one list, not a wall of cards. */
function ToolsList() {
  return (
    <section className="glass-card" aria-labelledby="tools-heading">
      <h2 id="tools-heading" className="px-6 pt-6 pb-3 text-xl">Study tools</h2>
      <ul className="grid sm:grid-cols-2">
        {TOOLS.map(({ to, icon: Icon, title, note }) => (
          <li key={to} className="border-t border-border sm:[&:nth-child(even)]:border-l">
            <Link
              to={to}
              className="group flex items-center gap-4 px-6 py-4 min-h-[76px] transition-colors hover:bg-sky focus-visible:bg-sky"
            >
              <span className="glass-icon">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{title}</span>
                <span className="block text-sm text-muted-foreground">{note}</span>
              </span>
              <ArrowRight
                className="w-4 h-4 shrink-0 text-ink-soft transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-navy motion-reduce:transition-none"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Dashboard = () => {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hasStudyPlan, setHasStudyPlan] = useState<boolean | null>(null);
  const [hasDiagnostic, setHasDiagnostic] = useState<boolean>(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadDashboardData = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session || !mounted) {
        setIsLoading(false);
        return;
      }

      setSession(session);

      try {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('test_date, onboarding_complete, has_study_plan, first_name')
          .eq('id', session.user.id)
          .maybeSingle();

        if (mounted && profileData) {
          setProfile(profileData);

          const today = localDateString();
          const { data: planCheck } = await supabase
            .from('study_plan_days')
            .select('the_date')
            .eq('user_id', session.user.id)
            .gte('the_date', today)
            .limit(1);

          const actuallyHasPlan = profileData.has_study_plan || (planCheck && planCheck.length > 0);
          setHasStudyPlan(actuallyHasPlan);

          const { data: diagnosticData } = await supabase
            .from('diagnostics')
            .select('id')
            .eq('user_id', session.user.id)
            .eq('source', 'diagnostic')
            .not('completed_at', 'is', null)
            .limit(1);

          setHasDiagnostic((diagnosticData?.length ?? 0) > 0);
        }
      } catch (error) {
        logger.error('[Dashboard] Error loading data:', error);
      }

      if (mounted) {
        setIsLoading(false);
      }
    };

    loadDashboardData();

    return () => {
      mounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-[3px] border-sky-2 border-t-trail mx-auto" />
          <p className="text-muted-foreground">Loading your dashboard…</p>
        </div>
      </div>
    );
  }

  const switchToSelfDirected = async () => {
    if (!session?.user?.id) return;
    if (!confirm('Switch to self-directed mode? Your study plan stays saved.')) return;
    const { error } = await supabase
      .from('profiles')
      .update({ has_study_plan: false })
      .eq('id', session.user.id);
    if (!error) {
      setHasStudyPlan(false);
      setProfile((prev) => (prev ? { ...prev, has_study_plan: false } : prev));
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    }
  };

  const greeting = profile?.first_name ? `Hey, ${profile.first_name}.` : 'Welcome back.';

  const diagnosticPrompt = !hasDiagnostic && (
    <section className="glass-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
      <div className="flex-1 min-w-0">
        <h2 className="text-xl">Find your starting point</h2>
        <p className="text-muted-foreground mt-1.5 max-w-[60ch]">
          The diagnostic shows which skills cost you the most points in each section, so your plan starts with those.
        </p>
      </div>
      <Link to="/diagnostic" className="btn-pill primary shrink-0">
        Take the diagnostic
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </section>
  );

  return (
    <div className="min-h-screen">
      <div className="container max-w-6xl mx-auto px-4 sm:px-6 pt-4 space-y-3">
        <ParentBanner />
        <TestWeekBanner />
      </div>

      <div className="container max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Greeting: the one navy ridge panel on the page, with Ledge and the next step */}
        <section className="ridge-panel animate-fade-in px-6 pt-7 sm:px-9 sm:pt-9">
          <svg
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 120 L0 70 L140 34 L260 66 L420 18 L560 60 L700 30 L860 72 L1000 26 L1200 64 L1200 120 Z" fill="#223463" />
            <path d="M0 120 L0 94 L180 68 L320 92 L520 62 L700 94 L880 66 L1060 90 L1200 78 L1200 120 Z" fill="#2B3F75" />
          </svg>

          <div className="relative grid gap-2 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="pb-9 sm:pb-11 min-w-0">
              <h1 className="text-[clamp(28px,4vw,44px)] font-extrabold text-white break-words">{greeting}</h1>
              <p className="on-navy mt-3 text-lg max-w-[46ch]">
                {hasStudyPlan
                  ? 'Your plan for today is ready. Start at the top and work down.'
                  : 'Pick something to work on, or let Preppit build a plan around your test date.'}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {hasStudyPlan ? (
                  <a href="#today" className="btn-pill primary">
                    Start today’s plan
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                ) : (
                  <button type="button" className="btn-pill primary" onClick={() => setWizardOpen(true)}>
                    Build my study plan
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <Link to="/simulation" className="btn-pill">
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                  Practice test
                </Link>
              </div>
            </div>

            <LedgeSays className="hidden md:flex self-end">{ledgeLineForToday()}</LedgeSays>
          </div>
        </section>

        {hasStudyPlan ? (
          <>
            <div id="today" className="scroll-mt-20">
              <StudyPlanWidget hasStudyPlan={hasStudyPlan ?? false} />
            </div>
            <WeeklyCalendar userId={session?.user?.id || ''} testDate={profile?.test_date} />
            {diagnosticPrompt}
            <div className="grid gap-5 md:grid-cols-2">
              <StreakCounter />
              <AchievementBadges />
            </div>
            <ToolsList />
            <MasteryDashboard />
            <WeakAreasCard />
            <div className="flex justify-end">
              <button
                type="button"
                className="min-h-[44px] text-sm font-bold text-ink-soft underline decoration-contour underline-offset-4 hover:text-navy"
                onClick={switchToSelfDirected}
              >
                Switch to self-directed
              </button>
            </div>
          </>
        ) : (
          <>
            {diagnosticPrompt}
            <ToolsList />
            <div className="grid gap-5 md:grid-cols-2">
              <StreakCounter />
              <AchievementBadges />
            </div>
            <MasteryDashboard />
            <WeakAreasCard />
          </>
        )}
      </div>

      <StudyPlanWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onPlanGenerated={() => {
          setHasStudyPlan(true);
          setProfile((prev) => (prev ? { ...prev, has_study_plan: true } : prev));
          queryClient.invalidateQueries({ queryKey: ['profile'] });
        }}
      />
    </div>
  );
};

export default Dashboard;
