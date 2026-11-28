import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatClock, type PointsReport } from '@/lib/coach/pointsReport';
import type { DebriefEntry } from '@/hooks/useCoach';

interface PointsHiddenPanelProps {
  report: PointsReport;
  coachLog?: DebriefEntry[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * "Where your points are hidden": where time went, and about how many more
 * correct answers were in reach at the student's own pace and accuracy.
 */
export function PointsHiddenPanel({ report: r, coachLog = [] }: PointsHiddenPanelProps) {
  const moveOn = coachLog.filter((e) => e.followed !== null);
  const followed = moveOn.filter((e) => e.followed).length;
  const nothingToFind = r.sinks.length === 0 && r.blanks === 0 && r.quickMisses.length === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where your points are hidden</CardTitle>
        <p className="text-sm text-muted-foreground">
          Estimates from your own pace on this test: about {r.myPaceSec}s per easy or medium question you got right.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {nothingToFind ? (
          <p className="text-sm">
            No time sinks, no blanks, no rushed misses. Your pacing held up. The points left are in the skills, so the
            missed questions below are the place to look.
          </p>
        ) : (
          <>
            <div className="rounded-lg border-l-4 border-primary bg-primary/5 p-4">
              <p className="text-lg font-semibold">
                About {plural(r.bottomLine, 'more correct answer')} {r.bottomLine === 1 ? 'was' : 'were'} in reach.
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                From time spent on a few long questions, rushed misses and blanks. An estimate, not a promise.
              </p>
            </div>

            <dl className="grid gap-4 sm:grid-cols-2">
              {r.sinks.length > 0 && (
                <div>
                  <dt className="font-semibold">Time sinks</dt>
                  <dd className="text-sm mt-1 space-y-0.5">
                    {r.sinks.map((s) => (
                      <div key={s.number}>
                        Question {s.number} ({s.difficulty.toLowerCase()}): {formatClock(s.timeSec)}, {s.correct ? 'right' : 'missed'}.
                      </div>
                    ))}
                  </dd>
                </div>
              )}
              {r.couldBuy > 0 && (
                <div>
                  <dt className="font-semibold">What that time could buy</dt>
                  <dd className="text-sm mt-1">
                    The {formatClock(r.sinkExtraSec)} past normal pace is about {plural(r.couldBuy, 'easy question')} at your pace.
                  </dd>
                </div>
              )}
              {r.blanks > 0 && (
                <div>
                  <dt className="font-semibold">Blanks</dt>
                  <dd className="text-sm mt-1">
                    {plural(r.blanks, 'blank')}. Wrong answers cost nothing, so a guess on each is worth about{' '}
                    {r.blankPoints < 1 ? 'a quarter of a point each' : plural(Math.round(r.blankPoints), 'point')}.
                  </dd>
                </div>
              )}
              {r.quickMisses.length > 0 && (
                <div>
                  <dt className="font-semibold">Quick misses</dt>
                  <dd className="text-sm mt-1">
                    {plural(r.quickMisses.length, 'easy or medium miss', 'easy or medium misses')} in under{' '}
                    {Math.round(r.targetSec / 2)}s (question {r.quickMisses.map((m) => m.number).join(', ')}). Reread what it asks.
                  </dd>
                </div>
              )}
              {r.passTwoFlagged > 0 && (
                <div>
                  <dt className="font-semibold">Pass two</dt>
                  <dd className="text-sm mt-1">
                    {plural(r.passTwoFlagged, 'question')} flagged. Pass two earned {plural(r.passTwoEarned, 'point')}.
                  </dd>
                </div>
              )}
              {moveOn.length > 0 && (
                <div>
                  <dt className="font-semibold">When Ledge said move on</dt>
                  <dd className="text-sm mt-1">
                    You moved on within 15 seconds {followed} of {moveOn.length} times.
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}
