import { describe, it, expect } from 'vitest';
import { initialState, press, homeLines, evalY, formatNumber, toFraction, type TIState } from './ti84Engine';
import { TI84_ALL_KEYS } from './ti84Layout';
import { calculatorLessons } from '@/data/calculatorLessons';

const run = (keys: string[], start: TIState = initialState()) => keys.reduce(press, start);
const last = (s: TIState) => s.history[s.history.length - 1]?.output;
const typeNum = (n: string) => n.split('').map((c) => (c === '.' ? 'decimal' : c));

describe('TI-84 home screen', () => {
  it('order of operations', () => {
    expect(last(run(['2', 'add', '3', 'multiply', '4', 'enter']))).toBe('14');
    expect(last(run(['lparen', '2', 'add', '3', 'rparen', 'multiply', '4', 'enter']))).toBe('20');
    // negation is below ^ on a TI: ⁻2² = ⁻4
    expect(last(run(['negative', '2', 'x^2', 'enter']))).toBe('⁻4');
    // ^ goes left to right: 2^3^2 = 64
    expect(last(run(['2', 'power', '3', 'power', '2', 'enter']))).toBe('64');
  });

  it('implicit multiplication and auto-closed parentheses', () => {
    expect(last(run(['2', 'lparen', '3', 'add', '1', 'enter']))).toBe('8');
    expect(last(run(['2nd', 'x^2', '1', '6', 'enter']))).toBe('4');
  });

  it('Ans is used when an operator starts the line', () => {
    const s = run(['5', 'enter', 'multiply', '3', 'enter']);
    expect(s.history[1].input).toBe('Ans×3');
    expect(last(s)).toBe('15');
  });

  it('trig respects MODE', () => {
    expect(last(run(['sin', '3', '0', 'enter']))).not.toBe('.5');
    expect(last(run(['mode', '2', 'sin', '3', '0', 'enter']))).toBe('0.5');
    expect(last(run(['mode', 'down', 'enter', 'cos', '9', '0', 'enter']))).toBe('0');
  });

  it('MATH ►Frac (lesson: 1:►Frac)', () => {
    expect(last(run(['1', 'divide', '3', 'add', '1', 'divide', '6', 'math', 'enter', 'enter']))).toBe('1/2');
    expect(last(run(['decimal', '7', '5', 'math', '1', 'enter']))).toBe('3/4');
  });

  it('errors look like a TI', () => {
    expect(last(run(['1', 'divide', '0', 'enter']))).toBe('ERR:DIVIDE BY 0');
    expect(last(run(['add', 'add', 'enter']))).toBe('ERR:SYNTAX');
    expect(last(run(['2nd', 'x^2', 'negative', '4', 'enter']))).toBe('ERR:DOMAIN');
  });

  it('STO▶ and variables', () => {
    const s = run(['5', 'sto', 'alpha', 'math', 'enter', 'alpha', 'math', 'x^2', 'enter']);
    expect(last(s)).toBe('25');
  });

  it('ENTER on an empty line repeats the last entry', () => {
    const s = run(['2', 'add', '2', 'enter', 'enter']);
    expect(s.history.length).toBe(2);
  });

  it('shows the typed line', () => {
    const s = run(['1', '2', 'add']);
    expect(homeLines(s).at(-1)?.text).toBe('12+');
  });
});

describe('TI-84 graphing', () => {
  it('Y=, intersect of two lines (Graph Both Sides lesson)', () => {
    // Y1 = 2X + 1, Y2 = ⁻X + 7  → intersect at X = 2
    let s = run(['y=', '2', 'x-t-theta-n', 'add', '1', 'enter', 'negative', 'x-t-theta-n', 'add', '7', 'graph']);
    expect(evalY(s, 0, 3)).toBe(7);
    s = run(['2nd', 'trace', '5'], s);
    expect(s.graphNote).toMatch(/Intersection\s+X=2\s+Y=5/);
  });

  it('zero of a quadratic nearest the cursor', () => {
    let s = run(['y=', 'x-t-theta-n', 'x^2', 'subtract', '7', 'x-t-theta-n', 'add', '1', '2', 'trace']);
    s = { ...s, traceX: 2.6 };
    s = run(['2nd', 'trace', '2'], s);
    expect(s.graphNote).toMatch(/Zero\s+X=3\s/);
  });

  it('trace moves along the function', () => {
    let s = run(['y=', 'x-t-theta-n', 'x^2', 'trace']);
    const x0 = s.traceX!;
    s = run(['right', 'right'], s);
    expect(s.traceX!).toBeGreaterThan(x0);
  });
});

describe('formatting', () => {
  it('numbers and fractions', () => {
    expect(formatNumber(1 / 3)).toBe('0.3333333333');
    expect(formatNumber(1.5e12)).toBe('1.5ᴇ12');
    expect(formatNumber(-0.0001)).toBe('⁻1ᴇ⁻4');
    expect(toFraction(0.625)).toBe('5/8');
    expect(toFraction(Math.PI)).toBeNull();
  });
  it('typing a decimal', () => {
    expect(last(run([...typeNum('2.5'), 'multiply', '4', 'enter']))).toBe('10');
  });
});

describe('Calculator Lab lessons', () => {
  it('every guided step presses a key that exists on the calculator', () => {
    const ids = new Set(TI84_ALL_KEYS.map((k) => k.id));
    for (const lesson of calculatorLessons) {
      if (!lesson.model.includes('TI-84')) continue;
      for (const step of lesson.interactiveSteps ?? []) {
        expect(ids.has(step.buttonId), `${lesson.id}: ${step.buttonId}`).toBe(true);
      }
    }
  });
});
