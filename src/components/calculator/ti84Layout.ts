// TI-84 Plus CE key layout, in the same positions as the real calculator.
// Key ids are referenced by Calculator Lab lessons (interactiveSteps.buttonId) and by ti84Engine.

export interface CalculatorButton {
  id: string;
  label: string;
  secondaryLabel?: string;
  alphaLabel?: string;
  color: 'primary' | 'secondary' | 'dark' | 'light' | 'arrow';
  width?: 'normal' | 'wide';
}

const k = (
  id: string, label: string, color: CalculatorButton['color'], secondaryLabel?: string, alphaLabel?: string,
): CalculatorButton => ({ id, label, color, secondaryLabel, alphaLabel });

/** Row under the screen. */
export const TI84_TOP: CalculatorButton[] = [
  k('y=', 'Y=', 'dark', 'STAT PLOT'),
  k('window', 'WINDOW', 'dark', 'TBLSET'),
  k('zoom', 'ZOOM', 'dark', 'FORMAT'),
  k('trace', 'TRACE', 'dark', 'CALC'),
  k('graph', 'GRAPH', 'dark', 'TABLE'),
];

/** Two rows of three keys left of the arrow pad. */
export const TI84_LEFT: CalculatorButton[][] = [
  [k('2nd', '2nd', 'primary'), k('mode', 'MODE', 'dark', 'QUIT'), k('del', 'DEL', 'dark', 'INS')],
  [k('alpha', 'ALPHA', 'secondary', 'A-LOCK'), k('x-t-theta-n', 'X,T,θ,n', 'dark', 'LINK'), k('stat', 'STAT', 'dark', 'LIST')],
];

export const TI84_ARROWS = {
  up: k('up', '▲', 'arrow'),
  left: k('left', '◀', 'arrow'),
  right: k('right', '▶', 'arrow'),
  down: k('down', '▼', 'arrow'),
};

/** The main 5-column block, top to bottom. */
export const TI84_MAIN: CalculatorButton[][] = [
  [k('math', 'MATH', 'dark', 'TEST', 'A'), k('apps', 'APPS', 'dark', 'ANGLE', 'B'), k('prgm', 'PRGM', 'dark', 'DRAW', 'C'), k('vars', 'VARS', 'dark', 'DISTR'), k('clear', 'CLEAR', 'dark')],
  [k('x^-1', 'x⁻¹', 'light', 'MATRIX', 'D'), k('sin', 'SIN', 'light', 'SIN⁻¹', 'E'), k('cos', 'COS', 'light', 'COS⁻¹', 'F'), k('tan', 'TAN', 'light', 'TAN⁻¹', 'G'), k('power', '^', 'light', 'π', 'H')],
  [k('x^2', 'x²', 'light', '√', 'I'), k('comma', ',', 'light', 'EE', 'J'), k('lparen', '(', 'light', '{', 'K'), k('rparen', ')', 'light', '}', 'L'), k('divide', '÷', 'light', 'e', 'M')],
  [k('log', 'LOG', 'light', '10ˣ', 'N'), k('7', '7', 'light', 'u', 'O'), k('8', '8', 'light', 'v', 'P'), k('9', '9', 'light', 'w', 'Q'), k('multiply', '×', 'light', '[', 'R')],
  [k('ln', 'LN', 'light', 'eˣ', 'S'), k('4', '4', 'light', 'L4', 'T'), k('5', '5', 'light', 'L5', 'U'), k('6', '6', 'light', 'L6', 'V'), k('subtract', '−', 'light', ']', 'W')],
  [k('sto', 'STO▶', 'light', 'RCL', 'X'), k('1', '1', 'light', 'L1', 'Y'), k('2', '2', 'light', 'L2', 'Z'), k('3', '3', 'light', 'L3', 'θ'), k('add', '+', 'light', 'MEM', '"')],
  [k('on', 'ON', 'dark', 'OFF'), k('0', '0', 'light', 'CATALOG'), k('decimal', '.', 'light', 'i', ':'), k('negative', '(−)', 'light', 'ANS', '?'), k('enter', 'ENTER', 'dark', 'ENTRY', 'SOLVE')],
];

/** Every key, for lookups and tests. */
export const TI84_ALL_KEYS: CalculatorButton[] = [
  ...TI84_TOP, ...TI84_LEFT.flat(), ...Object.values(TI84_ARROWS), ...TI84_MAIN.flat(),
];

/** @deprecated kept for older imports: the keys as rows. */
export const TI84_LAYOUT: CalculatorButton[][] = [TI84_TOP, ...TI84_LEFT, ...TI84_MAIN];

export const BUTTON_COLORS = {
  primary: {
    bg: 'hsl(199 80% 55%)', // 2nd key is light blue on the CE
    hover: 'hsl(199 80% 45%)',
    text: 'hsl(0 0% 100%)',
  },
  secondary: {
    bg: 'hsl(140 50% 50%)', // ALPHA key is green on the CE
    hover: 'hsl(140 50% 42%)',
    text: 'hsl(0 0% 100%)',
  },
  dark: {
    bg: 'hsl(215 25% 25%)',
    hover: 'hsl(215 25% 20%)',
    text: 'hsl(0 0% 100%)',
  },
  light: {
    bg: 'hsl(0 0% 95%)',
    hover: 'hsl(0 0% 88%)',
    text: 'hsl(215 25% 15%)',
  },
  arrow: {
    bg: 'hsl(215 25% 35%)',
    hover: 'hsl(215 25% 30%)',
    text: 'hsl(0 0% 100%)',
  },
};
