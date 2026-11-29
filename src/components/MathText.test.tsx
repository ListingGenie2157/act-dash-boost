import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { MathText, splitMath } from './MathText';

describe('splitMath', () => {
  it('finds \\( \\) and \\[ \\] math', () => {
    expect(splitMath('If a side is \\(x\\), then \\[x^2 = 36\\]')).toEqual([
      { kind: 'text', value: 'If a side is ' },
      { kind: 'math', value: 'x', display: false },
      { kind: 'text', value: ', then ' },
      { kind: 'math', value: 'x^2 = 36', display: true },
    ]);
  });

  it('leaves prices alone', () => {
    const text = 'A gym charges a one-time $25 sign-up fee plus $15 per month.';
    expect(splitMath(text)).toEqual([{ kind: 'text', value: text }]);
  });

  it('treats $...$ as math when it looks like math', () => {
    expect(splitMath('so $x^{-n} = \\frac{1}{x^n}$.')[1]).toEqual({ kind: 'math', value: 'x^{-n} = \\frac{1}{x^n}', display: false });
  });

  it('returns plain text unchanged', () => {
    expect(splitMath('No math here.')).toEqual([{ kind: 'text', value: 'No math here.' }]);
  });
});

describe('MathText', () => {
  it('typesets the math and keeps the words', () => {
    const { container } = render(<MathText text={'Solve \\(x^2 = 9\\) for x.'} />);
    expect(container.querySelector('.katex')).not.toBeNull();
    expect(container.textContent).toContain('Solve');
    expect(container.textContent).not.toContain('\\(');
  });

  it('does not break on bad LaTeX', () => {
    const { container } = render(<MathText text={'\\(\\frac{1}{\\)'} />);
    expect(container.textContent).toBeTruthy();
  });
});
