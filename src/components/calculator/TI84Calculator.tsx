import { useEffect, useReducer, useRef } from 'react';
import { VirtualCalculator } from './VirtualCalculator';
import {
  initialState, press, homeLines, evalY, display, formatNumber,
  MATH_MENU, CALC_MENU, ZOOM_MENU, GRAPH_PIXELS, type TIState,
} from './ti84Engine';

const SCREEN_BG = 'hsl(142 30% 85%)';
const INK = 'hsl(142 30% 15%)';
const FN_COLORS = ['#1d4ed8', '#dc2626', '#000000', '#7c3aed'];

function Menu({ title, items, index }: { title: string; items: string[]; index: number }) {
  return (
    <div className="text-left">
      <div className="mb-1 font-bold" style={{ background: INK, color: SCREEN_BG }}>&nbsp;{title}</div>
      {items.map((it, i) => (
        <div key={it} style={i === index ? { background: INK, color: SCREEN_BG } : undefined}>
          {i + 1}:{it}
        </div>
      ))}
    </div>
  );
}

function Graph({ s }: { s: TIState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = GRAPH_PIXELS, H = 165;

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const { xmin, xmax, ymin, ymax } = s.window;
    const px = (x: number) => ((x - xmin) / (xmax - xmin)) * W;
    const py = (y: number) => H - ((y - ymin) / (ymax - ymin)) * H;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    // axes and tick marks
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ymin < 0 && ymax > 0) { ctx.moveTo(0, py(0)); ctx.lineTo(W, py(0)); }
    if (xmin < 0 && xmax > 0) { ctx.moveTo(px(0), 0); ctx.lineTo(px(0), H); }
    ctx.stroke();
    for (let x = Math.ceil(xmin); x <= xmax; x++) { ctx.fillStyle = '#000'; ctx.fillRect(px(x), py(0) - 2, 1, 4); }
    for (let y = Math.ceil(ymin); y <= ymax; y++) { ctx.fillStyle = '#000'; ctx.fillRect(px(0) - 2, py(y), 4, 1); }
    // functions
    s.y.forEach((toks, i) => {
      if (!toks.length) return;
      ctx.strokeStyle = FN_COLORS[i];
      ctx.lineWidth = 2;
      ctx.beginPath();
      let pen = false;
      for (let p = 0; p <= W; p++) {
        const x = xmin + (p / W) * (xmax - xmin);
        const y = evalY(s, i, x);
        if (y === null || y > ymax * 4 || y < ymin * 4) { pen = false; continue; }
        if (!pen) { ctx.moveTo(p, py(y)); pen = true; } else ctx.lineTo(p, py(y));
      }
      ctx.stroke();
    });
    // trace cursor
    if (s.traceX !== null) {
      const y = evalY(s, s.traceFn, s.traceX);
      if (y !== null) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        const cx = px(s.traceX), cy = py(y);
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy);
        ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5);
        ctx.stroke();
      }
    }
  }, [s, W]);

  const traceY = s.traceX !== null ? evalY(s, s.traceFn, s.traceX) : null;
  return (
    <div>
      <canvas ref={ref} width={W} height={H} className="w-full h-auto rounded-sm" style={{ imageRendering: 'pixelated' }} />
      <div className="mt-1 text-[11px] leading-tight text-left min-h-[2.2em]">
        {s.graphNote ?? (s.traceX !== null
          ? <>Y{s.traceFn + 1}={display(s.y[s.traceFn])}<br />X={formatNumber(s.traceX)}&nbsp;&nbsp;Y={traceY === null ? '' : formatNumber(traceY)}</>
          : 'TRACE to move along a graph. 2nd TRACE for CALC.')}
      </div>
    </div>
  );
}

function Screen({ s }: { s: TIState }) {
  const status = (
    <div className="flex justify-between text-[10px] opacity-70 mb-1">
      <span>{s.angle}</span>
      <span>{s.mod === '2nd' ? '2nd' : s.mod === 'alpha' ? 'ALPHA' : ''}</span>
    </div>
  );
  let body;
  if (s.screen === 'math') body = <Menu title="MATH" items={MATH_MENU} index={s.menuIndex} />;
  else if (s.screen === 'calc') body = <Menu title="CALCULATE" items={CALC_MENU} index={s.menuIndex} />;
  else if (s.screen === 'zoom') body = <Menu title="ZOOM" items={ZOOM_MENU} index={s.menuIndex} />;
  else if (s.screen === 'mode') body = <Menu title="MODE (angle)" items={['RADIAN', 'DEGREE']} index={s.menuIndex} />;
  else if (s.screen === 'graph') body = <Graph s={s} />;
  else if (s.screen === 'y') {
    body = (
      <div className="text-left">
        {s.y.map((toks, i) => (
          <div key={i} className="flex gap-1" style={i === s.yRow ? { outline: `1px solid ${INK}` } : undefined}>
            <span style={{ color: FN_COLORS[i] }}>■</span>
            <span>Y{i + 1}=</span>
            <span className="break-all">{display(toks)}{i === s.yRow ? '▮' : ''}</span>
          </div>
        ))}
      </div>
    );
  } else {
    body = (
      <div className="space-y-0.5">
        {homeLines(s).map((l, i, arr) => (
          <div key={i} className={`break-all ${l.align === 'right' ? 'text-right' : 'text-left'}`}>
            {l.text}{i === arr.length - 1 ? '▮' : ''}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div
      className="w-full min-h-[11rem] rounded-lg p-2 font-mono text-sm border-2 shadow-inner overflow-hidden"
      style={{ background: SCREEN_BG, color: INK, borderColor: 'hsl(142 30% 75%)' }}
      aria-live="polite"
    >
      {status}
      {body}
    </div>
  );
}

/** A working TI-84 Plus CE (home screen, MATH, Y=, GRAPH, TRACE, CALC). */
export function TI84Calculator({ compact = false, className }: { compact?: boolean; className?: string }) {
  const [s, dispatch] = useReducer(press, undefined, initialState);
  return (
    <VirtualCalculator
      compact={compact}
      className={className}
      screen={<Screen s={s} />}
      modifier={s.mod}
      onButtonPress={dispatch}
    />
  );
}
