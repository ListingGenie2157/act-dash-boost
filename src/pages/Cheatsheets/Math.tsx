import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * The ACT gives no formula sheet, so this page lists every formula a student is
 * expected to know by heart. Keep it in step with the "Formulas to memorize"
 * checklist in the content audit; complex formulas the ACT supplies in the
 * question itself don't belong here.
 */
type Formula = { name: string; lines: string[]; note?: string };
type Group = { title: string; formulas: Formula[] };

const GROUPS: Group[] = [
  {
    title: 'Numbers & exponents',
    formulas: [
      {
        name: 'Exponent rules',
        lines: ['aᵐ · aⁿ = aᵐ⁺ⁿ', 'aᵐ ÷ aⁿ = aᵐ⁻ⁿ', '(aᵐ)ⁿ = aᵐⁿ', 'a⁰ = 1,  a⁻ⁿ = 1/aⁿ,  a^(1/n) = ⁿ√a'],
      },
      {
        name: 'Logarithms',
        lines: ['log_b x = y  means  bʸ = x', 'log(xy) = log x + log y', 'log(x/y) = log x − log y', 'log(xⁿ) = n · log x'],
      },
      { name: 'Percent change', lines: ['(new − old) ÷ old × 100%'] },
      {
        name: 'Complex numbers',
        lines: ['i = √−1,  i² = −1,  i³ = −i,  i⁴ = 1', '(a + bi)(a − bi) = a² + b²'],
      },
      {
        name: 'Sequences',
        lines: ['Arithmetic: aₙ = a₁ + (n − 1)d', 'Arithmetic sum: Sₙ = n(a₁ + aₙ) / 2', 'Geometric: aₙ = a₁ · rⁿ⁻¹'],
        note: 'd = common difference, r = common ratio',
      },
      { name: '2 × 2 determinant', lines: ['| a  b |', '| c  d |  = ad − bc'] },
    ],
  },
  {
    title: 'Algebra & coordinate geometry',
    formulas: [
      { name: 'Slope', lines: ['m = (y₂ − y₁) / (x₂ − x₁)'] },
      { name: 'Slope-intercept form', lines: ['y = mx + b'], note: 'm = slope, b = y-intercept' },
      {
        name: 'Parallel & perpendicular lines',
        lines: ['Parallel: same slope', 'Perpendicular: slopes multiply to −1'],
      },
      { name: 'Distance', lines: ['d = √((x₂ − x₁)² + (y₂ − y₁)²)'] },
      { name: 'Midpoint', lines: ['((x₁ + x₂)/2, (y₁ + y₂)/2)'] },
      { name: 'Circle equation', lines: ['(x − h)² + (y − k)² = r²'], note: 'center (h, k), radius r' },
      { name: 'Quadratic formula', lines: ['x = (−b ± √(b² − 4ac)) / 2a'] },
      {
        name: 'Discriminant b² − 4ac',
        lines: ['> 0: two real roots', '= 0: one real root', '< 0: no real roots (two complex)'],
      },
      {
        name: 'Parabola vertex',
        lines: ['x = −b / 2a for y = ax² + bx + c', 'Vertex form: y = a(x − h)² + k'],
      },
    ],
  },
  {
    title: 'Plane geometry',
    formulas: [
      {
        name: 'Area',
        lines: ['Rectangle: lw', 'Triangle: ½bh', 'Parallelogram: bh', 'Trapezoid: ½(b₁ + b₂)h'],
        note: 'h is always the perpendicular height',
      },
      { name: 'Circle', lines: ['Area: πr²', 'Circumference: 2πr = πd'] },
      {
        name: 'Arc length & sector area',
        lines: ['Arc: (θ/360) · 2πr', 'Sector: (θ/360) · πr²'],
        note: 'θ in degrees',
      },
      { name: 'Pythagorean theorem', lines: ['a² + b² = c²'] },
      {
        name: 'Special right triangles',
        lines: ['45°-45°-90°: x, x, x√2', '30°-60°-90°: x, x√3, 2x'],
      },
      {
        name: 'Polygon angles',
        lines: ['Interior sum: (n − 2) × 180°', 'One angle of a regular polygon: (n − 2) × 180° ÷ n', 'Exterior angles always sum to 360°'],
      },
    ],
  },
  {
    title: 'Solids',
    formulas: [
      {
        name: 'Volume',
        lines: ['Prism / box: Bh  (box: lwh)', 'Cylinder: πr²h', 'Cone: ⅓πr²h', 'Pyramid: ⅓Bh', 'Sphere: ⁴⁄₃πr³'],
        note: 'B = area of the base',
      },
      {
        name: 'Surface area',
        lines: ['Box: 2(lw + lh + wh)', 'Cylinder: 2πr² + 2πrh', 'Sphere: 4πr²'],
      },
    ],
  },
  {
    title: 'Trigonometry',
    formulas: [
      { name: 'SOH-CAH-TOA', lines: ['sin θ = opp/hyp', 'cos θ = adj/hyp', 'tan θ = opp/adj'] },
      {
        name: 'Special angles',
        lines: ['30°: sin ½, cos √3/2, tan 1/√3', '45°: sin √2/2, cos √2/2, tan 1', '60°: sin √3/2, cos ½, tan √3'],
      },
      { name: 'Pythagorean identity', lines: ['sin²θ + cos²θ = 1'] },
      {
        name: 'Graphs of sine & cosine',
        lines: ['y = a sin(bx): amplitude |a|, period 2π / |b|'],
      },
      { name: 'Law of sines', lines: ['a / sin A = b / sin B = c / sin C'] },
      { name: 'Law of cosines', lines: ['c² = a² + b² − 2ab cos C'] },
    ],
  },
  {
    title: 'Statistics & probability',
    formulas: [
      {
        name: 'Mean, median, mode, range',
        lines: ['Mean: sum ÷ count', 'Median: middle value in order', 'Mode: most frequent', 'Range: max − min'],
      },
      { name: 'Probability', lines: ['P(A) = favorable outcomes ÷ total outcomes', 'P(not A) = 1 − P(A)'] },
      {
        name: 'Two events',
        lines: ['Independent: P(A and B) = P(A) · P(B)', 'P(A or B) = P(A) + P(B) − P(A and B)'],
      },
      { name: 'Combinations', lines: ['C(n, r) = n! / (r!(n − r)!)'], note: 'order doesn’t matter' },
      { name: 'Permutations', lines: ['P(n, r) = n! / (n − r)!'], note: 'order matters' },
      { name: 'Expected value', lines: ['E = sum of (each value × its probability)'] },
    ],
  },
  {
    title: 'Word problems',
    formulas: [
      { name: 'Distance', lines: ['d = rt'] },
      { name: 'Work together', lines: ['1/a + 1/b = 1/t'], note: 'a, b = each person’s time alone; t = time together' },
      { name: 'Simple interest', lines: ['I = Prt'] },
      { name: 'Compound interest', lines: ['A = P(1 + r/n)ⁿᵗ', 'Once a year: A = P(1 + r)ᵗ'] },
    ],
  },
];

const STRATEGIES = [
  'Plug in the answer choices (backsolving)',
  'Pick easy numbers for variables',
  'Draw the figure if one isn’t given',
  'Check units in word problems',
  'Estimate before you calculate',
  'Use the calculator for arithmetic, not for thinking',
];

const MathCheatsheet = () => {
  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6 no-print">
          <h1 className="text-3xl font-bold">ACT Math Cheatsheet</h1>
          <Button onClick={() => window.print()}>Print Cheatsheet</Button>
        </div>

        <div className="print-content bg-white text-black p-8 rounded-lg shadow-lg">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-2">Formulas to Memorize</h1>
            <p className="text-lg text-gray-600">The ACT gives you no formula sheet. These are the ones to know by heart.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {GROUPS.map((group) => (
              <Card key={group.title} className="break-inside-avoid">
                <CardHeader>
                  <CardTitle className="text-xl">{group.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {group.formulas.map((formula) => (
                    <div key={formula.name}>
                      <h4 className="font-semibold">{formula.name}</h4>
                      {formula.lines.map((line) => (
                        <p key={line} className="text-sm font-mono whitespace-pre-wrap">
                          {line}
                        </p>
                      ))}
                      {formula.note ? <p className="text-xs text-gray-600">{formula.note}</p> : null}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8">
            <Card className="break-inside-avoid">
              <CardHeader>
                <CardTitle className="text-xl">Key Strategies</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {STRATEGIES.map((tip) => (
                    <li key={tip}>• {tip}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <style
          dangerouslySetInnerHTML={{
            __html: `
            @media print {
              .no-print { display: none !important; }
              .print-content { box-shadow: none !important; }
              body { -webkit-print-color-adjust: exact !important; }
            }
          `,
          }}
        />
      </div>
    </div>
  );
};

export default MathCheatsheet;
