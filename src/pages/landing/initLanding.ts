/**
 * Demos and motion for the homepage. Ported from the approved prototype
 * (.impeccable/sketches/climb-coach.html). Everything is scoped to `root` and
 * every timer, frame, listener and observer is released by the returned cleanup,
 * so React can mount and unmount the page safely.
 */
import { GOAT_SVG } from './goat';

type Step = [number, () => void];

const POKES = [
  'Poking the coach during a timed section. Bold.',
  'I’m not distracted. I’m thinking about four things at once.',
  'Goats can climb almost straight up a cliff. I usually pick the wrong cliff first.',
  'I had a point. It’s around here somewhere.',
  'I’ve read about four hundred ACT passages. I remember most of one.',
  'Focus. Focus. ...Is that a sandwich?',
  'Yes, one horn is longer. It’s for emphasis.',
  'The short horn is from a cliff in 2019. We don’t talk about it.',
  'I’m on a break. My brain didn’t tell me, but I’m on one.',
];

const MIN_TIP = 'You’ve spent a minute on this one. Consider marking it and moving on if you’re stuck.';
const NINETY_TIP = '90 seconds on one question. Time to move on and keep your pace.';

const QUESTIONS = [
  { sec: 'Math', n: 'Question 12 of 45', budget: 67, text: 'If 3x − 7 = 11, what is the value of x?', c: ['4', '6', '18', '3'], a: 1,
    tip: 'Stuck? Try plugging in the answer choices. Start with the middle value.' },
  { sec: 'English', n: 'Question 23 of 50', budget: 42, text: 'The team, along with its two coaches, <u>are traveling</u> to the tournament on Friday.', c: ['NO CHANGE', 'is traveling', 'were traveling', 'have been traveling'], a: 1,
    tip: 'Remember: read the FULL sentence, not just the underlined part.' },
  { sec: 'Math', n: 'Question 31 of 45', budget: 67, text: 'A jacket that costs $40 is on sale for 25% off. What is the sale price?', c: ['$10', '$15', '$30', '$35'], a: 2,
    tip: 'When formulas fail, test the answers. The right one will work.' },
];

const MOMENTS = [
  { k: 'One minute on a question', sec: 'Math', q: 'Question 18 of 45', c: '1:00', w: 'on this question', say: 'You’ve spent a minute on this one. Consider marking it and moving on if you’re stuck.' },
  { k: 'Falling behind pace', sec: 'Reading', q: 'Question 11 of 36', c: '26:30', w: 'left in section', say: 'You’re using time faster than questions. Pick up the pace a bit.' },
  { k: 'Halfway through', sec: 'Science', q: 'Question 20 of 40', c: '20:05', w: 'left in section', say: 'You’re halfway there. Keep up the great work.' },
  { k: 'Five minutes left', sec: 'English', q: 'Question 44 of 50', c: '4:58', w: 'left in section', say: 'Less than 5 minutes left! Fill in any blanks. There’s no penalty for guessing.' },
  { k: 'Starting the second pass', sec: 'Math', q: 'Flagged: 6 questions', c: '9:40', w: 'left in section', say: 'You’ve seen everything once. Now let’s tackle those tricky ones.' },
  { k: 'An English choice says OMIT', sec: 'English', q: 'Question 17 of 50', c: '22:15', w: 'left in section', say: 'See an OMIT option? Consider it seriously. The ACT loves conciseness.' },
  { k: 'A Reading answer feels right', sec: 'Reading', q: 'Question 25 of 36', c: '14:20', w: 'left in section', say: 'Can you point to where the passage says this? Find the exact evidence.' },
  { k: 'A Science graph appears', sec: 'Science', q: 'Question 8 of 40', c: '33:40', w: 'left in section', say: 'Check those axis labels! X and Y axes tell you what you’re looking at.' },
];

const BANDS = [
  { lo: 18, hi: 21, pct: '', amt: 'Automatic awards are uncommon here', four: '', txt: 'Some state programs start in this range, like Louisiana’s TOPS Opportunity Award at a 20. Every point gained moves your teen toward the first automatic tiers.' },
  { lo: 22, hi: 24, pct: 'Roughly the 63rd to 74th percentile', amt: 'Limited automatic awards', four: '', txt: 'Automatic awards show up mostly at regional universities. Louisiana’s TOPS Performance Award starts at a 23. Most flagships set their automatic merit floor above this band.' },
  { lo: 25, hi: 27, pct: 'Roughly the 78th to 87th percentile', amt: 'About $2,000 to $8,000 a year', four: '$8,000 to $32,000 over four years', txt: 'Entry-level automatic awards at flagship universities start here. Louisiana’s TOPS Honors Award starts at a 27.' },
  { lo: 28, hi: 30, pct: 'Roughly the 89th to 93rd percentile', amt: 'About $8,000 to $16,000 a year', four: '$32,000 to $64,000 over four years', txt: 'Mid-tier automatic awards at many flagships. It’s also where many test-optional schools draw their line for merit scholarships.' },
  { lo: 31, hi: 33, pct: 'Roughly the 95th to 98th percentile', amt: 'Up to full tuition', four: '', txt: 'Upper-tier awards. At some flagships, the top out-of-state tier covers full tuition.' },
  { lo: 34, hi: 36, pct: '99th percentile', amt: 'Full tuition, often plus a stipend', four: '', txt: 'The highest institutional tiers, and a realistic floor for competitive national scholarships, which also require essays and interviews.' },
];

export function initLanding(root: HTMLElement): () => void {
  const reduce = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = typeof IntersectionObserver !== 'undefined';

  // ---- lifetime bookkeeping ----
  const timeouts = new Set<number>();
  const observers: IntersectionObserver[] = [];
  const unlisten: Array<() => void> = [];
  let rafId = 0;
  let dead = false;

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timeouts.delete(id); if (!dead) fn(); }, ms);
    timeouts.add(id);
    return id;
  };
  const cancel = (id: number | null | undefined) => {
    if (id == null) return;
    clearTimeout(id); timeouts.delete(id);
  };
  const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, fn, opts);
    unlisten.push(() => el.removeEventListener(type, fn, opts));
  };
  const observe = (el: Element, cb: (entry: IntersectionObserverEntry, o: IntersectionObserver) => void, threshold: number) => {
    if (!hasIO) return;
    const o = new IntersectionObserver((es) => es.forEach((e) => cb(e, o)), { threshold });
    o.observe(el);
    observers.push(o);
  };

  const $ = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`) as T;
  const all = <T extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel));
  const restart = (el: Element, cls: string) => { el.classList.remove(cls); void (el as HTMLElement).offsetWidth; el.classList.add(cls); };

  // ---- Ledge ----
  let pokeI = 0;
  const goatNode = () => {
    const t = document.createElement('template');
    t.innerHTML = GOAT_SVG.trim();
    return t.content.firstElementChild as SVGElement;
  };
  function makeLedge(host: HTMLElement) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'goat-btn'; btn.setAttribute('aria-label', 'Tap Ledge');
    btn.appendChild(goatNode());
    host.insertBefore(btn, host.firstChild);
    const bubble = host.querySelector('.bubble') as HTMLElement;
    const txt = host.querySelector('.txt') as HTMLElement;
    const api = {
      say(t: string) { host.classList.remove('glance'); txt.textContent = t; bubble.classList.add('show'); restart(host, 'hop'); },
      hide() { bubble.classList.remove('show'); },
      quiet(v: boolean) { host.classList.toggle('quiet', v); },
      glance(v: boolean) { host.classList.toggle('glance', v); },
      nudge(card?: Element | null, flag?: Element | null) {
        // a goat's nudge: lean back, headbutt the card, point at the way out
        host.classList.remove('glance', 'hop');
        restart(host, 'nudge');
        if (card) restart(card, 'bumped');
        if (flag) restart(flag, 'wiggle');
        later(() => host.classList.remove('nudge'), 800);
      },
      onPoke: null as null | (() => void),
    };
    on(btn, 'click', () => { host.classList.remove('quiet'); api.say(POKES[pokeI++ % POKES.length]); api.onPoke?.(); });
    return api;
  }

  // ---- ridge parallax ----
  const layers = all<SVGGElement>('.ridges g[data-depth]');
  if (!reduce) {
    on(window, 'scroll', () => {
      const y = window.scrollY; if (y > 1200) return;
      layers.forEach((g) => { g.style.transform = `translateY(${y * Number(g.dataset.depth)}px)`; });
    }, { passive: true });
  }

  // ---- hero demo ----
  const demo = $('demo');
  const flagBtn = $<HTMLButtonElement>('flagBtn');
  const ledge = makeLedge($('heroLedge'));
  const SPEED = 4;
  let qi = 0, mode: 'coached' | 'timed' = 'coached', start = performance.now(), busy = false, drifted = false;
  let qTimers: number[] = [];
  const stage = $('stage'), clock = $('clock'), bar = $('paceBar');
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const clearQ = () => { qTimers.forEach(cancel); qTimers = []; };
  const at = (sec: number, fn: () => void) => qTimers.push(later(fn, (sec * 1000) / SPEED));
  const coach = (t: string) => { if (mode === 'coached') ledge.say(t); };

  function render(animateIn: boolean) {
    const q = QUESTIONS[qi];
    const el = document.createElement('div');
    el.className = 'q' + (animateIn ? ' in' : '');
    const sub = document.createElement('div'); sub.className = 'q-sub'; sub.textContent = `${q.sec}, ${q.n}`;
    const text = document.createElement('p'); text.className = 'q-text'; text.innerHTML = q.text; // static, trusted copy
    const choices = document.createElement('div'); choices.className = 'choices';
    q.c.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice';
      const letter = document.createElement('b'); letter.textContent = 'ABCD'[i];
      b.append(letter, c);
      on(b, 'click', () => answer(i, b));
      choices.appendChild(b);
    });
    el.append(sub, text, choices);
    const old = stage.querySelector('.q');
    if (old) { old.classList.add('out'); later(() => old.remove(), 440); }
    stage.appendChild(el);
    if (animateIn) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('in')));
    begin();
  }
  function begin() {
    clearQ(); ledge.hide(); ledge.glance(false); busy = false; start = performance.now();
    at(24, () => coach(QUESTIONS[qi].tip));
    // once per visit: Ledge drifts off, then catches himself
    if (!drifted) {
      at(38, () => { if (mode === 'coached') { ledge.hide(); ledge.glance(true); } });
      at(46, () => { if (mode === 'coached') { drifted = true; coach('...sorry. Thought I saw a snack. Where were we? Right. The clock.'); } });
    }
    at(60, () => { if (mode !== 'coached') return; ledge.nudge(demo, flagBtn); later(() => coach(MIN_TIP), 420); });
    at(90, () => { if (mode !== 'coached') return; ledge.nudge(demo, flagBtn); later(() => coach(NINETY_TIP), 420); });
  }
  ledge.onPoke = () => { later(() => { if (!busy) ledge.hide(); }, 3200); };
  const frame = () => {
    const s = ((performance.now() - start) / 1000) * SPEED, q = QUESTIONS[qi];
    clock.textContent = fmt(s);
    bar.style.transform = `scaleX(${Math.min(s / q.budget, 1)})`;
    bar.classList.toggle('late', s > q.budget * 0.8);
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
  function answer(i: number, btn: HTMLElement) {
    if (busy) return; busy = true; clearQ();
    const s = ((performance.now() - start) / 1000) * SPEED, ok = i === QUESTIONS[qi].a;
    btn.classList.add(ok ? 'right' : 'wrong');
    if (mode === 'coached') {
      if (ok) ledge.say(s <= QUESTIONS[qi].budget ? `${fmt(s)}. Under test pace. Show-off.` : `Right answer, ${fmt(s)}. I once stared at a fence for an hour, so no judgment. But flag it sooner next time.`);
      else ledge.say('Missed. It goes in your error bank and comes back in review. Happens to everyone. Mostly me.');
    } else ledge.hide();
    later(next, 2200);
  }
  function next() { qi = (qi + 1) % QUESTIONS.length; render(true); }
  on(flagBtn, 'click', () => {
    if (busy) return; busy = true; clearQ();
    if (mode === 'coached') ledge.say('Flagged. You’ll come back to it on your second pass. Letting go is a skill. I’m still working on it.'); else ledge.hide();
    later(next, 1800);
  });
  const segs = all<HTMLButtonElement>('.seg button');
  segs.forEach((b) => on(b, 'click', () => {
    segs.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    mode = b.dataset.mode === 'timed' ? 'timed' : 'coached';
    begin();
    ledge.quiet(false);
    if (mode === 'timed') {
      ledge.say('Timed mode. Just you and the clock, like test day. I’ll be totally quiet. ...This is very hard for me.');
      qTimers.push(later(() => { ledge.hide(); ledge.quiet(true); }, 3400));
    } else {
      ledge.say('I’m back! Did you miss me? Don’t answer that.');
      qTimers.push(later(() => ledge.hide(), 2600));
    }
  }));
  render(false);
  later(() => {
    if (!busy && mode === 'coached') {
      ledge.say('Hi, I’m Ledge. Try this one. If the clock gets away from you, I’ll give you a nudge. A literal one. I have horns.');
      later(() => { if (!busy) ledge.hide(); }, 5200);
    }
  }, 900);

  // ---- what Ledge says ----
  const ml = $('moments');
  const sLedge = makeLedge($('saysLedge'));
  const miniBar = root.querySelector('.mini-bar');
  MOMENTS.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'moment'; b.type = 'button';
    const tag = document.createElement('span'); tag.textContent = m.sec;
    b.append(m.k, tag);
    b.setAttribute('aria-pressed', String(i === 0));
    on(b, 'click', () => pick(i));
    ml.appendChild(b);
  });
  function pick(i: number) {
    const m = MOMENTS[i];
    ml.querySelectorAll('.moment').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    $('m2sec').textContent = m.sec; $('m2q').textContent = m.q;
    $('m2clock').textContent = m.c; $('m2what').textContent = m.w;
    if (i < 2) { sLedge.nudge(miniBar); later(() => sLedge.say(m.say), 380); } else sLedge.say(m.say);
  }
  pick(0);

  // ---- ADHD tools ----
  const mock = $('mock');
  const ORDER = ['bail', 'twopass', 'chunk', 'streak', 'reason', 'break'] as const;
  type Tool = (typeof ORDER)[number];
  let tTimers: number[] = [], auto = true, cur = 0, autoTimer: number | null = null, toolsVisible = !hasIO;
  const tAt = (ms: number, fn: () => void) => tTimers.push(later(fn, ms));
  const popEl = (el: Element) => restart(el, 'pop');
  const tagSpans = () => Array.from($('tags').querySelectorAll('span'));
  function resetMock() {
    tTimers.forEach(cancel); tTimers = [];
    $('mq').classList.remove('out'); $('banked').classList.remove('show'); $('bailBtn').classList.remove('press');
    $('passPill').textContent = 'Pass 1 of 2'; $('passPill').classList.remove('on');
    $('chunks').classList.remove('go'); $('streakN').textContent = '4';
    $('breakPill').textContent = 'Break after this section'; $('breakPill').classList.remove('on');
    tagSpans().forEach((s, i) => s.classList.toggle('sel', i === 1));
  }
  const DEMO: Record<Tool, () => void> = {
    bail() { tAt(500, () => $('bailBtn').classList.add('press')); tAt(700, () => { $('bailBtn').classList.remove('press'); $('mq').classList.add('out'); $('banked').classList.add('show'); }); },
    twopass() { tAt(900, () => { $('passPill').textContent = 'Pass 2 of 2, 6 flagged'; $('passPill').classList.add('on'); popEl($('passPill')); }); },
    chunk() { tAt(300, () => $('chunks').classList.add('go')); },
    streak() { [700, 1700, 2700].forEach((ms, i) => tAt(ms, () => { $('streakN').textContent = String(5 + i); popEl($('streakPill')); })); },
    reason() { const s = tagSpans(); [0, 2, 3, 1].forEach((k, i) => tAt(500 + i * 800, () => s.forEach((x, j) => x.classList.toggle('sel', j === k)))); },
    break() { $('breakPill').classList.add('on'); $('breakPill').textContent = 'Break 2:00'; for (let i = 1; i <= 4; i++) tAt(i * 800, () => { $('breakPill').textContent = `Break 1:${String(60 - i).padStart(2, '0')}`; }); },
  };
  const toolBtns = all<HTMLButtonElement>('.tool');
  function tool(t: Tool, fromUser = false) {
    resetMock();
    toolBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.t === t));
      const tb = b.querySelector('.tbar') as HTMLElement;
      tb.classList.remove('run');
      if (b.dataset.t === t && auto) restart(tb, 'run');
    });
    mock.querySelectorAll<HTMLElement>('[data-tool]').forEach((el) => el.classList.toggle('hl', el.dataset.tool === t));
    if (!reduce) DEMO[t]();
    cur = ORDER.indexOf(t);
    cancel(autoTimer); autoTimer = null;
    if (auto && !fromUser && !reduce) {
      autoTimer = later(() => { autoTimer = null; if (toolsVisible) tool(ORDER[(cur + 1) % ORDER.length]); }, 4200);
    }
  }
  toolBtns.forEach((b) => on(b, 'click', () => { auto = false; cancel(autoTimer); autoTimer = null; tool(b.dataset.t as Tool, true); }));
  observe(mock, (e) => { toolsVisible = e.isIntersecting; if (toolsVisible && auto && autoTimer == null) tool(ORDER[cur]); }, 0.35);
  tool('bail');

  // ---- plan visuals ----
  const dotsEl = $('skillDots');
  for (let i = 0; i < 120; i++) dotsEl.appendChild(document.createElement('i'));
  // sample spread for the illustration, not real data
  const seq = Array.from(dotsEl.children).map((_, i) => {
    const v = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    return v < 0.5 ? '#18264A' : v < 0.78 ? '#8FA8CF' : '#FF6B1A';
  });
  const played = new Set<number>();
  function playStop(i: number) {
    if (played.has(i)) return; played.add(i);
    if (i === 0) Array.from(dotsEl.children).forEach((d, k) => later(() => { (d as HTMLElement).style.background = seq[k]; }, reduce ? 0 : k * 9));
    if (i === 1) all('.task').forEach((t, k) => later(() => t.classList.add('done'), reduce ? 0 : 600 + k * 700));
  }

  // ---- reward approve ----
  const approve = $<HTMLButtonElement>('approve');
  on(approve, 'click', () => { approve.textContent = 'Approved'; approve.disabled = true; });

  // ---- trail ----
  const trail = $('trail'), fill = $('trailFill'), stops = all<HTMLElement>('#trail .stop');
  const onScroll = () => {
    const r = trail.getBoundingClientRect();
    const p = r.height ? Math.max(0, Math.min(1, (window.innerHeight * 0.62 - r.top) / r.height)) : 1;
    fill.style.transform = `scaleY(${p})`;
    stops.forEach((s, i) => {
      const lit = !r.height || (s.offsetTop + 10) / r.height <= p + 0.001;
      s.classList.toggle('lit', lit);
      if (lit) playStop(i);
    });
  };
  on(window, 'scroll', onScroll, { passive: true });
  onScroll();

  // ---- why it matters: trail draws, flags plant ----
  const climb = $('climb');
  if (hasIO) observe(climb, (e, o) => { if (e.isIntersecting) { climb.classList.add('go'); o.disconnect(); } }, 0.4);
  else climb.classList.add('go');

  // ---- score explorer ----
  {
    const r = $<HTMLInputElement>('exScore'), num = $('exNum'), pct = $('exPct'), band = $('exBand');
    const amt = $('exAmt'), four = $('exFour'), txt = $('exText'), steps = $('exSteps');
    BANDS.forEach((_, i) => { const s = document.createElement('i'); s.style.height = `${26 + i * 14}%`; steps.appendChild(s); });
    let last = -1, touched = false;
    const set = (raw: number | string) => {
      const v = Number(raw);
      num.textContent = String(v);
      r.style.setProperty('--p', `${((v - 18) / 18) * 100}%`);
      const i = BANDS.findIndex((b) => v >= b.lo && v <= b.hi), b = BANDS[i];
      r.setAttribute('aria-valuetext', `${v}: ${b.amt}`);
      pct.textContent = b.pct;
      Array.from(steps.children).forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('past', k < i); });
      if (i !== last) { last = i; band.textContent = `ACT ${b.lo} to ${b.hi}`; amt.textContent = b.amt; four.textContent = b.four; txt.textContent = b.txt; }
    };
    on(r, 'input', () => { touched = true; set(r.value); });
    set(24);
    if (!reduce) {
      observe($('explore'), (e, o) => {
        if (!e.isIntersecting) return; o.disconnect();
        [25, 26, 27, 28].forEach((v, k) => later(() => { if (!touched) { r.value = String(v); set(v); } }, 500 + k * 450));
      }, 0.6);
    }
  }

  // ---- feature tiles: each plays only while on screen ----
  function tileLoop(el: HTMLElement, build: () => Step[], still: () => void) {
    if (reduce || !hasIO) { still(); return; }
    let ts: number[] = [], playing = false;
    const play = () => {
      let t = 0;
      build().forEach(([d, fn]) => { t += d; ts.push(later(fn, t)); });
      ts.push(later(() => { if (playing) play(); }, t + 900));
    };
    observe(el, (e) => {
      if (e.isIntersecting && !playing) { playing = true; play(); }
      else if (!e.isIntersecting && playing) { playing = false; ts.forEach(cancel); ts = []; }
    }, 0.35);
  }
  const typeInto = (node: HTMLElement, text: string, ms: number): Step[] =>
    Array.from({ length: text.length }, (_, i) => [ms, () => { node.textContent = text.slice(0, i + 1); }] as Step);

  // Coach Mode: coached, then timed with Ledge silent
  {
    const g = $('cvGoat'); g.appendChild(goatNode());
    const modeEl = $('cvMode'), cvClock = $('cvClock'), pace = $('cvPace'), q = $('cvQ'), say = $('cvSay'), think = $('cvThink'), flag = $('cvFlag');
    const f = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const tick = (from: number, to: number): Step[] => {
      const o: Step[] = [];
      for (let s = from; s <= to; s += 2) o.push([90, () => { cvClock.textContent = f(s); pace.style.transform = `scaleX(${Math.min(1, s / 67)})`; }]);
      return o;
    };
    const reset = (timed: boolean) => {
      q.classList.remove('out'); flag.classList.remove('press'); say.classList.remove('show'); think.classList.remove('show');
      modeEl.textContent = timed ? 'Timed' : 'Coached'; modeEl.classList.toggle('timed', timed); g.classList.toggle('dim', timed);
      cvClock.textContent = '0:40'; pace.style.transform = 'scaleX(.6)';
    };
    const press = (): Step[] => [[0, () => flag.classList.add('press')], [220, () => flag.classList.remove('press')], [60, () => q.classList.add('out')]];
    tileLoop($('fCoach'), () => [
      [0, () => reset(false)], ...tick(40, 64),
      [200, () => { say.classList.add('show'); restart(g, 'nudge'); }],
      [1600, () => g.classList.remove('nudge')], ...press(),
      [900, () => reset(true)], ...tick(40, 64),
      [400, () => think.classList.add('show')],
      [1500, () => {}], ...press(), [700, () => {}],
    ], () => { reset(true); think.classList.add('show'); });
  }

  // Lessons: the five steps of every lesson
  {
    const STEPS: Array<[string, string]> = [
      ['The rule', 'A comma alone can’t join two complete sentences. Add and, but or so, or use a period.'],
      ['Guided example', '“The bus was late, we walked.” Can each side stand alone? Yes, so the comma needs help: “late, so we walked.”'],
      ['Common traps', 'The ACT hides this error after a long opening phrase, so the sentence still sounds fine out loud.'],
      ['On their own', 'Four practice sentences, each with the reasoning explained after they answer.'],
      ['10-question check', '9 of 10 correct. The skill moves up in their plan.'],
    ];
    const bars = Array.from($('lBar').children), card = $('lCard'), cnt = $('lCount');
    const title = card.querySelector('b') as HTMLElement, body = card.querySelector('p') as HTMLElement;
    const fillCard = (i: number) => { title.textContent = STEPS[i][0]; body.textContent = STEPS[i][1]; cnt.textContent = `Step ${i + 1} of 5`; };
    const show = (i: number) => {
      card.classList.add('swap');
      later(() => { fillCard(i); card.classList.remove('swap'); }, 200);
      bars.forEach((b, k) => b.classList.toggle('on', k <= i));
    };
    fillCard(0);
    tileLoop($('fLesson'), () => STEPS.map((_, i) => [i ? 2600 : 0, () => show(i)] as Step).concat([[2600, () => {}]]), () => {
      fillCard(4); bars.forEach((b) => b.classList.add('on'));
    });
  }

  // Pacing Lab: four run styles
  {
    const RUNS = [
      { n: 5, ms: 260, cap: '5 questions, 30 seconds each' },
      { n: 20, ms: 95, cap: '20 questions at real ACT pace' },
      { n: 10, ms: 150, cap: '10 questions, then a planned break', brk: true },
      { n: 10, ms: 150, cap: '10 questions from mixed skills', mix: true },
    ];
    type Run = (typeof RUNS)[number];
    const chips = Array.from($('pChips').children), ticks = $('pTicks'), cap = $('pCap');
    const setup = (r: Run) => {
      ticks.replaceChildren();
      for (let i = 0; i < r.n; i++) ticks.appendChild(document.createElement('i'));
      if (r.brk) { const b = document.createElement('span'); b.className = 'brk'; b.textContent = 'Break'; ticks.appendChild(b); }
      cap.textContent = r.cap;
    };
    const fillTick = (r: Run, i: number) => { const t = ticks.children[i]; t.classList.add('f'); if (r.mix) t.classList.add(`m${(i * 7) % 4}`); };
    tileLoop($('fPace'), () => {
      const out: Step[] = [];
      RUNS.forEach((r, k) => {
        out.push([k ? 900 : 0, () => { chips.forEach((c, j) => c.classList.toggle('on', j === k)); setup(r); }]);
        for (let i = 0; i < r.n; i++) out.push([i ? r.ms : 400, () => fillTick(r, i)]);
        if (r.brk) out.push([200, () => ticks.querySelector('.brk')?.classList.add('show')]);
      });
      return out;
    }, () => {
      chips[2].classList.add('on'); setup(RUNS[2]);
      for (let i = 0; i < 10; i++) fillTick(RUNS[2], i);
      ticks.querySelector('.brk')?.classList.add('show');
    });
  }

  // Calculator: graph both sides instead of solving
  {
    const e1 = $('cE1'), e2 = $('cE2'), l1 = $('cL1'), l2 = $('cL2'), pt = $('cPt');
    const clear = () => { e1.textContent = ''; e2.textContent = ''; [l1, l2, pt].forEach((n) => n.classList.remove('on')); };
    tileLoop($('fCalc'), () => [
      [0, clear], ...typeInto(e1, 'y = 3x − 7', 70), [150, () => l1.classList.add('on')],
      [500, () => {}], ...typeInto(e2, 'y = 11', 70), [150, () => l2.classList.add('on')],
      [650, () => pt.classList.add('on')], [2600, () => {}],
    ], () => { e1.textContent = 'y = 3x − 7'; e2.textContent = 'y = 11'; [l1, l2, pt].forEach((n) => n.classList.add('on')); });
  }

  // AI tutor: asks back instead of answering
  {
    const me = $('tMe'), ai = $('tAi'), tt = ai.querySelector('.tt') as HTMLElement;
    const Q = 'I keep missing the comma ones. What am I not seeing?';
    const A = 'Let’s test it. Cover everything after the comma. Could what’s left stand on its own as a sentence?';
    const words = A.split(' ');
    tileLoop($('fTutor'), () => [
      [0, () => { me.classList.remove('show'); ai.classList.remove('show', 'typed'); me.textContent = ''; tt.textContent = ''; }],
      [300, () => me.classList.add('show')], ...typeInto(me, Q, 32),
      [500, () => ai.classList.add('show')], [1100, () => ai.classList.add('typed')],
      ...words.map((_, i) => [70, () => { tt.textContent = words.slice(0, i + 1).join(' '); }] as Step),
      [3200, () => {}],
    ], () => { me.textContent = Q; tt.textContent = A; me.classList.add('show'); ai.classList.add('show', 'typed'); });
  }

  // ADHD tools: light each one in turn
  {
    const ps = Array.from($('aPills').children);
    tileLoop($('fAdhd'), () => ps.map((_, i) => [i ? 700 : 0, () => ps.forEach((x, k) => x.classList.toggle('on', k === i))] as Step)
      .concat([[700, () => ps.forEach((x) => x.classList.remove('on'))]]), () => {});
  }

  return () => {
    dead = true;
    timeouts.forEach((id) => clearTimeout(id)); timeouts.clear();
    cancelAnimationFrame(rafId);
    observers.forEach((o) => o.disconnect());
    unlisten.forEach((u) => u());
    // remove nodes this script created, so a remount starts clean
    root.querySelectorAll('.goat-btn, #stage .q, #moments .moment, #skillDots i, #exSteps i, #cvGoat svg, #pTicks > *').forEach((n) => n.remove());
  };
}
