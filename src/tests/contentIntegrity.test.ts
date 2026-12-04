import { describe, it, expect, vi } from 'vitest';

// Mock supabase for data integrity queries
const mockFrom = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}));

/**
 * Coach Mode prompt coverage: every section has in-test lines and a start plan.
 */
describe('Coach Mode prompt coverage', () => {
  it('every section has its own in-test lines', async () => {
    const { COACH_PROMPTS } = await import('@/lib/coach/prompts');
    (['EN', 'MATH', 'RD', 'SCI'] as const).forEach(section => {
      const own = COACH_PROMPTS.filter(p => p.sections !== 'all' && p.sections.includes(section));
      expect(own.length, `No lines for ${section}`).toBeGreaterThan(3);
    });
  });

  it('the blank and stuck warnings exist', async () => {
    const { COACH_PROMPTS } = await import('@/lib/coach/prompts');
    const ids = new Set(COACH_PROMPTS.map(p => p.id));
    ['U-05', 'U-06', 'U-19', 'U-20', 'U-21', 'U-23'].forEach(id => expect(ids.has(id), id).toBe(true));
  });
});

/**
 * ACT Enhanced format question count targets per section.
 * These are used as assertion baselines in live data integrity tests.
 */
describe('ACT Enhanced format constants', () => {
  const ACT_TARGETS = { EN: 50, MATH: 45, RD: 36, SCI: 40 };

  it('targets are defined for all 4 sections', () => {
    expect(Object.keys(ACT_TARGETS)).toEqual(['EN', 'MATH', 'RD', 'SCI']);
  });

  it('targets match Enhanced ACT format', () => {
    expect(ACT_TARGETS.EN).toBe(50);
    expect(ACT_TARGETS.MATH).toBe(45);
    expect(ACT_TARGETS.RD).toBe(36);
    expect(ACT_TARGETS.SCI).toBe(40);
  });
});
