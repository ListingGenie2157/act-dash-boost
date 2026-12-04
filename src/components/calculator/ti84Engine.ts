/**
 * A working TI-84 Plus CE for practice: home screen math, MATH menu (►Frac, ►Dec, ³, ³√, ˣ√, abs),
 * STO▶ variables, Ans, MODE radian/degree, Y= editor, GRAPH, TRACE and CALC (value, zero, minimum,
 * maximum, intersect). Pure state machine: press(state, keyId) → new state.
 * It follows TI order of operations: negation below ^, ^ evaluated left to right, implicit
 * multiplication at the same level as ×.
 */

export type Screen = 'home' | 'math' | 'mode' | 'y' | 'graph' | 'calc' | 'zoom';
export type Mod = 'none' | '2nd' | 'alpha';

export interface TIState {
  tokens: string[];
  history: Array<{ input: string; output: string }>;
  lastInput: string[];
  ans: number;
  mod: Mod;
  angle: 'RADIAN' | 'DEGREE';
  vars: Record<string, number>;
  screen: Screen;
  menuIndex: number;
  y: string[][];
  yRow: number;
  traceFn: number;
  traceX: number | null;
  graphNote: string | null;
  window: { xmin: number; xmax: number; ymin: number; ymax: number };
}

export const STANDARD_WINDOW = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };
export const GRAPH_PIXELS = 264; // TI-84 Plus CE graph width in pixels

export function initialState(): TIState {
  return {
    tokens: [], history: [], lastInput: [], ans: 0, mod: 'none', angle: 'RADIAN', vars: {},
    screen: 'home', menuIndex: 0, y: [[], [], [], []], yRow: 0, traceFn: 0, traceX: null, graphNote: null,
    window: { ...STANDARD_WINDOW },
  };
}

export const MATH_MENU = ['►Frac', '►Dec', '³', '³√(', 'ˣ√', 'abs('];
export const CALC_MENU = ['value', 'zero', 'minimum', 'maximum', 'intersect'];
export const ZOOM_MENU = ['ZStandard', 'ZSquare', 'ZDecimal'];

/* ------------------------------------------------------------------ keys */

const DIGITS = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);

const ALPHA: Record<string, string> = {
  math: 'A', apps: 'B', prgm: 'C', 'x^-1': 'D', sin: 'E', cos: 'F', tan: 'G', power: 'H', 'x^2': 'I',
  comma: 'J', lparen: 'K', rparen: 'L', divide: 'M', log: 'N', '7': 'O', '8': 'P', '9': 'Q', multiply: 'R',
  ln: 'S', '4': 'T', '5': 'U', '6': 'V', subtract: 'W', sto: 'X', '1': 'Y', '2': 'Z', '3': 'θ',
};

/** Token a key types, plain or with 2nd. */
const TYPE: Record<string, [string | null, string | null]> = {
  add: ['+', null], subtract: ['−', null], multiply: ['×', null], divide: ['÷', 'e'],
  power: ['^', 'π'], 'x^2': ['²', '√('], 'x^-1': ['⁻¹', null], comma: [',', 'ᴇ'],
  lparen: ['(', null], rparen: [')', null], decimal: ['.', null], negative: ['⁻', 'Ans'],
  sin: ['sin(', 'sin⁻¹('], cos: ['cos(', 'cos⁻¹('], tan: ['tan(', 'tan⁻¹('],
  log: ['log(', '10^('], ln: ['ln(', 'e^('], sto: ['→', null], 'x-t-theta-n': ['X', null],
};

/** Tokens that need a left operand; typed first on an empty line they get "Ans" in front, like a TI. */
const NEEDS_LEFT = new Set(['+', '−', '×', '÷', '^', '²', '⁻¹', '³', '→', '►Frac', '►Dec', 'ˣ√']);

export const display = (tokens: string[]) => tokens.join('');

/* --------------------------------------------------------------- parser */

type Node =
  | { t: 'num'; v: number }
  | { t: 'var'; name: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: string; a: Node; b: Node }
  | { t: 'post'; op: string; a: Node }
  | { t: 'fn'; name: string; args: Node[] };

export class CalcError extends Error {}

const FUNCS = new Set(['sin(', 'cos(', 'tan(', 'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(', 'log(', 'ln(', '10^(', 'e^(', '√(', '³√(', 'abs(']);
const CONSTS = new Set(['π', 'e', 'Ans']);
const isVar = (t: string) => /^[A-Zθ]$/.test(t);

function startsPrimary(t: string | undefined): boolean {
  if (t === undefined) return false;
  return DIGITS.has(t) || t === '.' || t === '(' || FUNCS.has(t) || CONSTS.has(t) || isVar(t);
}

export function parse(tokens: string[]): Node {
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];

  function number(): Node {
    let s = '';
    while (peek() !== undefined && (DIGITS.has(peek()!) || peek() === '.')) s += next();
    if (peek() === 'ᴇ') {
      next();
      let e = '';
      if (peek() === '⁻') { next(); e = '-'; }
      while (peek() !== undefined && DIGITS.has(peek()!)) e += next();
      if (e === '' || e === '-') throw new CalcError('SYNTAX');
      s = `${s || '1'}e${e}`;
    }
    if (s === '.' || (s.match(/\./g)?.length ?? 0) > 1) throw new CalcError('SYNTAX');
    return { t: 'num', v: Number(s) };
  }

  function primary(): Node {
    const t = peek();
    if (t === undefined) throw new CalcError('SYNTAX');
    if (DIGITS.has(t) || t === '.' || t === 'ᴇ') return number();
    if (t === '(') {
      next();
      const e = expr();
      if (peek() === ')') next();
      return e;
    }
    if (FUNCS.has(t)) {
      next();
      const args = [expr()];
      while (peek() === ',') { next(); args.push(expr()); }
      if (peek() === ')') next();
      return { t: 'fn', name: t, args };
    }
    if (CONSTS.has(t) || isVar(t)) { next(); return { t: 'var', name: t }; }
    throw new CalcError('SYNTAX');
  }

  function postfix(): Node {
    let n = primary();
    while (peek() === '²' || peek() === '⁻¹' || peek() === '³') n = { t: 'post', op: next()!, a: n };
    return n;
  }

  function exponent(): Node {
    if (peek() === '⁻') { next(); return { t: 'neg', a: exponent() }; }
    return postfix();
  }

  function power(): Node {
    let n = postfix();
    while (peek() === '^' || peek() === 'ˣ√') {
      const op = next()!;
      n = { t: 'bin', op, a: n, b: exponent() };
    }
    return n;
  }

  function unary(): Node {
    if (peek() === '⁻') { next(); return { t: 'neg', a: unary() }; }
    return power();
  }

  function term(): Node {
    let n = unary();
    for (;;) {
      if (peek() === '×' || peek() === '÷') { const op = next()!; n = { t: 'bin', op, a: n, b: unary() }; continue; }
      if (startsPrimary(peek())) { n = { t: 'bin', op: '×', a: n, b: unary() }; continue; }
      return n;
    }
  }

  function expr(): Node {
    let n = term();
    while (peek() === '+' || peek() === '−') { const op = next()!; n = { t: 'bin', op, a: n, b: term() }; }
    return n;
  }

  const tree = expr();
  if (i < tokens.length) throw new CalcError('SYNTAX');
  return tree;
}

export interface EvalEnv { vars: Record<string, number>; ans: number; angle: 'RADIAN' | 'DEGREE'; x?: number }

export function evaluate(n: Node, env: EvalEnv): number {
  const toRad = (v: number) => (env.angle === 'DEGREE' ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (env.angle === 'DEGREE' ? (v * 180) / Math.PI : v);
  const ev = (m: Node) => evaluate(m, env);
  let r: number;
  switch (n.t) {
    case 'num': r = n.v; break;
    case 'var':
      if (n.name === 'π') r = Math.PI;
      else if (n.name === 'e') r = Math.E;
      else if (n.name === 'Ans') r = env.ans;
      else if (n.name === 'X' && env.x !== undefined) r = env.x;
      else r = env.vars[n.name] ?? 0;
      break;
    case 'neg': r = -ev(n.a); break;
    case 'post': {
      const a = ev(n.a);
      if (n.op === '²') r = a * a;
      else if (n.op === '³') r = a * a * a;
      else { if (a === 0) throw new CalcError('DIVIDE BY 0'); r = 1 / a; }
      break;
    }
    case 'bin': {
      const a = ev(n.a), b = ev(n.b);
      if (n.op === '+') r = a + b;
      else if (n.op === '−') r = a - b;
      else if (n.op === '×') r = a * b;
      else if (n.op === '÷') { if (b === 0) throw new CalcError('DIVIDE BY 0'); r = a / b; }
      else if (n.op === '^') r = realPow(a, b);
      else { // a ˣ√ b = b^(1/a)
        if (a === 0) throw new CalcError('DOMAIN');
        r = realPow(b, 1 / a, a);
      }
      break;
    }
    case 'fn': {
      const a = ev(n.args[0]);
      switch (n.name) {
        case 'sin(': r = Math.sin(toRad(a)); break;
        case 'cos(': r = Math.cos(toRad(a)); break;
        case 'tan(': {
          const c = Math.cos(toRad(a));
          if (Math.abs(c) < 1e-12) throw new CalcError('DOMAIN');
          r = Math.tan(toRad(a));
          break;
        }
        case 'sin⁻¹(': if (a < -1 || a > 1) throw new CalcError('DOMAIN'); r = fromRad(Math.asin(a)); break;
        case 'cos⁻¹(': if (a < -1 || a > 1) throw new CalcError('DOMAIN'); r = fromRad(Math.acos(a)); break;
        case 'tan⁻¹(': r = fromRad(Math.atan(a)); break;
        case 'log(': if (a <= 0) throw new CalcError('DOMAIN'); r = Math.log10(a); break;
        case 'ln(': if (a <= 0) throw new CalcError('DOMAIN'); r = Math.log(a); break;
        case '10^(': r = Math.pow(10, a); break;
        case 'e^(': r = Math.exp(a); break;
        case '√(': if (a < 0) throw new CalcError('DOMAIN'); r = Math.sqrt(a); break;
        case '³√(': r = Math.cbrt(a); break;
        case 'abs(': r = Math.abs(a); break;
        default: throw new CalcError('SYNTAX');
      }
      break;
    }
  }
  if (!Number.isFinite(r)) throw new CalcError(Number.isNaN(r) ? 'DOMAIN' : 'OVERFLOW');
  // Trig of exact multiples (sin π, cos 90°) comes back as 1e-16: show 0 like a TI.
  return Math.abs(r) < 1e-13 ? 0 : r;
}

function realPow(a: number, b: number, rootIndex?: number): number {
  if (a < 0) {
    // Odd roots of negatives are real: (-8)^(1/3) = -2
    const idx = rootIndex ?? (Math.abs(1 / b - Math.round(1 / b)) < 1e-9 ? Math.round(1 / b) : NaN);
    if (!Number.isInteger(b) && Number.isInteger(idx) && Math.abs(idx) % 2 === 1) return -Math.pow(-a, b);
    if (!Number.isInteger(b)) throw new CalcError('NONREAL ANS');
  }
  return Math.pow(a, b);
}

/* --------------------------------------------------------------- format */

export function formatNumber(x: number): string {
  if (x === 0) return '0';
  const neg = x < 0;
  const ax = Math.abs(x);
  let s: string;
  if (ax >= 1e10 || ax < 1e-3) {
    const [m, e] = ax.toExponential(9).split('e');
    s = `${trimZeros(m)}ᴇ${Number(e) < 0 ? '⁻' : ''}${Math.abs(Number(e))}`;
  } else {
    s = trimZeros(Number(ax.toPrecision(10)).toString());
  }
  return (neg ? '⁻' : '') + s;
}
const trimZeros = (s: string) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);

export function toFraction(x: number): string | null {
  if (Number.isInteger(x)) return formatNumber(x);
  const sign = x < 0 ? '⁻' : '';
  let ax = Math.abs(x);
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1;
  for (let i = 0; i < 30; i++) {
    const a = Math.floor(ax);
    [h1, h0] = [a * h1 + h0, h1];
    [k1, k0] = [a * k1 + k0, k1];
    if (k1 > 9999) return null;
    if (Math.abs(Math.abs(x) - h1 / k1) < 1e-10) return `${sign}${h1}/${k1}`;
    const frac = ax - a;
    if (frac < 1e-12) break;
    ax = 1 / frac;
  }
  return null;
}

/* ---------------------------------------------------------------- run */

function runLine(state: TIState, tokens: string[]): TIState {
  let toks = [...tokens];
  let fmt: 'none' | 'frac' | 'dec' = 'none';
  const lastTok = toks[toks.length - 1];
  if (lastTok === '►Frac') { fmt = 'frac'; toks = toks.slice(0, -1); }
  else if (lastTok === '►Dec') { fmt = 'dec'; toks = toks.slice(0, -1); }

  let storeTo: string | null = null;
  const arrow = toks.indexOf('→');
  if (arrow >= 0) {
    const target = toks.slice(arrow + 1);
    if (target.length !== 1 || !isVar(target[0])) return pushError(state, tokens, 'SYNTAX');
    storeTo = target[0];
    toks = toks.slice(0, arrow);
  }

  try {
    const value = evaluate(parse(toks), { vars: state.vars, ans: state.ans, angle: state.angle });
    const out = fmt === 'frac' ? toFraction(value) ?? formatNumber(value) : formatNumber(value);
    return {
      ...state,
      tokens: [],
      lastInput: tokens,
      ans: value,
      vars: storeTo ? { ...state.vars, [storeTo]: value } : state.vars,
      history: [...state.history, { input: display(tokens), output: out }].slice(-30),
    };
  } catch (e) {
    return pushError(state, tokens, e instanceof CalcError ? e.message : 'SYNTAX');
  }
}

function pushError(state: TIState, tokens: string[], msg: string): TIState {
  return {
    ...state, tokens: [], lastInput: tokens,
    history: [...state.history, { input: display(tokens), output: `ERR:${msg}` }].slice(-30),
  };
}

/** Value of Y(fnIndex) at x, or null where it is undefined. */
export function evalY(state: TIState, fnIndex: number, x: number): number | null {
  const toks = state.y[fnIndex];
  if (!toks || toks.length === 0) return null;
  try {
    return evaluate(parse(toks), { vars: state.vars, ans: state.ans, angle: state.angle, x });
  } catch {
    return null;
  }
}

const definedFns = (s: TIState) => s.y.map((t, i) => (t.length ? i : -1)).filter((i) => i >= 0);
const traceStep = (s: TIState) => (s.window.xmax - s.window.xmin) / GRAPH_PIXELS;

function bisect(f: (x: number) => number | null, lo: number, hi: number): number | null {
  let flo = f(lo), fhi = f(hi);
  if (flo === null || fhi === null) return null;
  if (flo === 0) return lo;
  if (fhi === 0) return hi;
  if (Math.sign(flo) === Math.sign(fhi)) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm === null) return null;
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else { hi = mid; fhi = fm; }
  }
  return (lo + hi) / 2;
}

/** Root of f nearest to x0 inside the window. */
export function nearestRoot(f: (x: number) => number | null, x0: number, xmin: number, xmax: number): number | null {
  const n = 800;
  const step = (xmax - xmin) / n;
  let best: number | null = null;
  for (let i = 0; i < n; i++) {
    const a = xmin + i * step, b = a + step;
    const r = bisect(f, a, b);
    if (r !== null && (best === null || Math.abs(r - x0) < Math.abs(best - x0))) best = r;
  }
  return best;
}

function extremum(f: (x: number) => number | null, x0: number, xmin: number, xmax: number, kind: 'min' | 'max'): number | null {
  const sign = kind === 'min' ? 1 : -1;
  const n = 800;
  const step = (xmax - xmin) / n;
  const vals: Array<number | null> = [];
  for (let i = 0; i <= n; i++) vals.push(f(xmin + i * step));
  let best: number | null = null;
  for (let i = 1; i < n; i++) {
    const a = vals[i - 1], b = vals[i], c = vals[i + 1];
    if (a === null || b === null || c === null) continue;
    if (sign * b <= sign * a && sign * b <= sign * c) {
      // golden-section refine
      let lo = xmin + (i - 1) * step, hi = xmin + (i + 1) * step;
      for (let j = 0; j < 60; j++) {
        const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
        const f1 = f(m1), f2 = f(m2);
        if (f1 === null || f2 === null) break;
        if (sign * f1 < sign * f2) hi = m2; else lo = m1;
      }
      const x = (lo + hi) / 2;
      if (best === null || Math.abs(x - x0) < Math.abs(best - x0)) best = x;
    }
  }
  return best;
}

function runCalc(state: TIState, item: number): TIState {
  const fns = definedFns(state);
  if (!fns.length) return { ...state, screen: 'graph', graphNote: 'Enter a function in Y= first.' };
  const fn = fns.includes(state.traceFn) ? state.traceFn : fns[0];
  const x0 = state.traceX ?? (state.window.xmin + state.window.xmax) / 2;
  const f = (x: number) => evalY(state, fn, x);
  const { xmin, xmax } = state.window;
  let x: number | null = null;
  let label = '';
  if (item === 0) { x = x0; label = 'Value'; }
  else if (item === 1) { x = nearestRoot(f, x0, xmin, xmax); label = 'Zero'; }
  else if (item === 2) { x = extremum(f, x0, xmin, xmax, 'min'); label = 'Minimum'; }
  else if (item === 3) { x = extremum(f, x0, xmin, xmax, 'max'); label = 'Maximum'; }
  else {
    if (fns.length < 2) return { ...state, screen: 'graph', graphNote: 'Intersect needs two functions in Y=.' };
    const [a, b] = fns.includes(fn) && fns.indexOf(fn) < fns.length - 1 ? [fn, fns[fns.indexOf(fn) + 1]] : [fns[0], fns[1]];
    x = nearestRoot((t) => {
      const ya = evalY(state, a, t), yb = evalY(state, b, t);
      return ya === null || yb === null ? null : ya - yb;
    }, x0, xmin, xmax);
    label = 'Intersection';
    if (x !== null) {
      const yv = evalY(state, a, x)!;
      return { ...state, screen: 'graph', traceFn: a, traceX: x, ans: x, graphNote: `${label}  X=${formatNumber(x)}  Y=${formatNumber(yv)}` };
    }
  }
  if (x === null) return { ...state, screen: 'graph', traceFn: fn, graphNote: `ERR:NO SIGN CHANGE` };
  const yv = f(x);
  return {
    ...state, screen: 'graph', traceFn: fn, traceX: x, ans: x,
    graphNote: `${label}  X=${formatNumber(x)}  Y=${yv === null ? 'undefined' : formatNumber(yv)}`,
  };
}

function typeInto(state: TIState, tok: string): TIState {
  if (state.screen === 'y') {
    const y = state.y.map((r, i) => (i === state.yRow ? [...r, tok] : r));
    return { ...state, y };
  }
  const tokens = state.tokens.length === 0 && NEEDS_LEFT.has(tok) ? ['Ans', tok] : [...state.tokens, tok];
  return { ...state, screen: 'home', tokens };
}

export function press(state: TIState, keyId: string): TIState {
  const mod = state.mod;
  const s: TIState = { ...state, mod: 'none' };

  // modifiers
  if (keyId === '2nd') return { ...state, mod: mod === '2nd' ? 'none' : '2nd' };
  if (keyId === 'alpha') return { ...state, mod: mod === 'alpha' ? 'none' : 'alpha' };

  // menus take digits / arrows / enter
  if (s.screen === 'math' || s.screen === 'calc' || s.screen === 'zoom' || s.screen === 'mode') {
    const items = s.screen === 'math' ? MATH_MENU : s.screen === 'calc' ? CALC_MENU : s.screen === 'zoom' ? ZOOM_MENU : ['RADIAN', 'DEGREE'];
    const choose = (i: number): TIState => {
      if (s.screen === 'math') return typeInto({ ...s, screen: 'home' }, items[i]);
      if (s.screen === 'calc') return runCalc(s, i);
      if (s.screen === 'zoom') {
        const w = i === 0 ? { ...STANDARD_WINDOW } : i === 1 ? { xmin: -15.16, xmax: 15.16, ymin: -10, ymax: 10 } : { xmin: -6.6, xmax: 6.6, ymin: -4.1, ymax: 4.1 };
        return { ...s, window: w, screen: 'graph', graphNote: null, traceX: null };
      }
      return { ...s, angle: i === 0 ? 'RADIAN' : 'DEGREE', screen: 'home' };
    };
    if (DIGITS.has(keyId) && Number(keyId) >= 1 && Number(keyId) <= items.length) return choose(Number(keyId) - 1);
    if (keyId === 'up' || keyId === 'left') return { ...s, menuIndex: (s.menuIndex - 1 + items.length) % items.length };
    if (keyId === 'down' || keyId === 'right') return { ...s, menuIndex: (s.menuIndex + 1) % items.length };
    if (keyId === 'enter') return choose(s.menuIndex);
    if (keyId === 'clear' || (keyId === 'mode' && mod === '2nd')) return { ...s, screen: s.screen === 'calc' || s.screen === 'zoom' ? 'graph' : 'home' };
    // any other key leaves the menu and is handled normally
    return press({ ...s, screen: 'home', mod }, keyId);
  }

  // alpha letters
  if (mod === 'alpha' && ALPHA[keyId]) return typeInto(s, ALPHA[keyId]);

  if (mod === '2nd') {
    if (keyId === 'mode') return { ...s, screen: 'home', graphNote: null };
    if (keyId === 'trace') return { ...s, screen: 'calc', menuIndex: 0 };
    if (keyId === 'enter') return { ...s, screen: 'home', tokens: [...s.lastInput] };
    if (keyId === 'del') return s;
    const second = TYPE[keyId]?.[1];
    if (second) return typeInto(s, second);
  }

  switch (keyId) {
    case 'math': return { ...s, screen: 'math', menuIndex: 0 };
    case 'mode': return { ...s, screen: 'mode', menuIndex: s.angle === 'RADIAN' ? 0 : 1 };
    case 'y=': return { ...s, screen: 'y', yRow: 0 };
    case 'zoom': return { ...s, screen: 'zoom', menuIndex: 0 };
    case 'window': return { ...s, window: { ...STANDARD_WINDOW }, screen: 'graph', graphNote: 'Window: standard (−10 to 10).' };
    case 'graph': return { ...s, screen: 'graph', traceX: null, graphNote: null };
    case 'trace': {
      const fns = definedFns(s);
      if (!fns.length) return { ...s, screen: 'graph', graphNote: 'Enter a function in Y= first.' };
      const fn = fns.includes(s.traceFn) ? s.traceFn : fns[0];
      return { ...s, screen: 'graph', traceFn: fn, traceX: s.traceX ?? (s.window.xmin + s.window.xmax) / 2, graphNote: null };
    }
    case 'clear':
      if (s.screen === 'y') return { ...s, y: s.y.map((r, i) => (i === s.yRow ? [] : r)) };
      if (s.screen === 'graph') return { ...s, screen: 'home' };
      return s.tokens.length ? { ...s, tokens: [] } : { ...s, history: [] };
    case 'del':
      if (s.screen === 'y') return { ...s, y: s.y.map((r, i) => (i === s.yRow ? r.slice(0, -1) : r)) };
      return { ...s, tokens: s.tokens.slice(0, -1) };
    case 'up':
      if (s.screen === 'y') return { ...s, yRow: Math.max(0, s.yRow - 1) };
      if (s.screen === 'graph' && s.traceX !== null) {
        const fns = definedFns(s); const i = fns.indexOf(s.traceFn);
        return { ...s, traceFn: fns[(i - 1 + fns.length) % fns.length] ?? s.traceFn, graphNote: null };
      }
      if (s.screen === 'home' && s.history.length) return { ...s, tokens: [...s.lastInput] };
      return s;
    case 'down':
      if (s.screen === 'y') return { ...s, yRow: Math.min(s.y.length - 1, s.yRow + 1) };
      if (s.screen === 'graph' && s.traceX !== null) {
        const fns = definedFns(s); const i = fns.indexOf(s.traceFn);
        return { ...s, traceFn: fns[(i + 1) % fns.length] ?? s.traceFn, graphNote: null };
      }
      return s;
    case 'left':
    case 'right':
      if (s.screen === 'graph' && s.traceX !== null) {
        const dx = traceStep(s) * (keyId === 'left' ? -1 : 1);
        const x = Math.min(s.window.xmax, Math.max(s.window.xmin, s.traceX + dx));
        return { ...s, traceX: x, graphNote: null };
      }
      return s;
    case 'enter':
      if (s.screen === 'y') return { ...s, yRow: Math.min(s.y.length - 1, s.yRow + 1) };
      if (s.screen === 'graph') return s;
      if (s.tokens.length === 0) return s.lastInput.length ? runLine(s, s.lastInput) : s;
      return runLine({ ...s, screen: 'home' }, s.tokens);
    case 'on':
    case 'stat':
    case 'apps':
    case 'prgm':
    case 'vars':
      return s;
  }

  if (DIGITS.has(keyId)) return typeInto(s, keyId);
  const plain = TYPE[keyId]?.[0];
  if (plain) return typeInto(s, plain);
  return s;
}

/** What the home screen shows: the history and the line being typed. */
export function homeLines(state: TIState): Array<{ text: string; align: 'left' | 'right' }> {
  const lines: Array<{ text: string; align: 'left' | 'right' }> = [];
  state.history.forEach((h) => {
    lines.push({ text: h.input, align: 'left' });
    lines.push({ text: h.output, align: 'right' });
  });
  lines.push({ text: display(state.tokens), align: 'left' });
  return lines.slice(-8);
}
