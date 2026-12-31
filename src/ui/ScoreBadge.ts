import { ALL, countBits, NOTE, TREASURE_NAMES, TREASURES, treasureBit, type Outcome, type Score } from '../core/score';
import type { TreasureKind } from '../level/levelData';

const SVG = 'http://www.w3.org/2000/svg';
/** siluetas llenas: a trece pixeles una linea fina no se distingue. */
const SHAPES: Readonly<Record<TreasureKind | 'note', string>> = {
  note: 'M8.5 5.2 20 2.5v13.2a3.3 3 0 1 1-2.2-2.8V7.4l-7.1 1.7v9.6a3.3 3 0 1 1-2.2-2.8z',
  lollipop: 'M5.3 6.5a7 7 0 0 1 13.4 0Q12 9.1 5.3 6.5zM5 8.1Q12 10.9 19 8.1a7 7 0 0 1-6 7.3V22a1 1 0 0 1-2 0v-6.6a7 7 0 0 1-6-7.3z',
  headphones: 'M12 2a8.6 8.6 0 0 1 8.6 8.6V14H22v7h-1.4v-3h-1.3v4.5h-1.4V18h-1.3v3H15v-9.5h3.2v-.9a6.2 6.2 0 0 0-12.4 0v.9H9V21H7.4v-3H6.1v4.5H4.7V18H3.4v3H2v-7h1.4v-3.4A8.6 8.6 0 0 1 12 2z',
  player: 'M7.5 1.5h9A2.5 2.5 0 0 1 19 4v13a2.5 2.5 0 0 1-2.5 2.5H15v3H9v-3H7.5A2.5 2.5 0 0 1 5 17V4a2.5 2.5 0 0 1 2.5-2.5zM7.5 4v4.5h9V4zM12 10.8a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z',
};

function createIcon(shape: keyof typeof SHAPES, isOn: boolean): SVGSVGElement {
  const icon = document.createElementNS(SVG, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.classList.add(shape === 'note' ? 'score-note' : 'score-treasure');
  icon.classList.toggle('is-on', isOn);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', SHAPES[shape]);
  path.setAttribute('fill-rule', 'evenodd');
  icon.append(path);
  return icon;
}

/** resumen de un nivel en una fila: tres notas y tres coleccionables. */
export function fillBadge(root: HTMLElement, { notes, treasures }: Score): void {
  const count = countBits(notes);
  root.setAttribute('aria-label', `${count} de 3 notas, ${countBits(treasures)} de 3 coleccionables`);
  root.replaceChildren(
    // aca importa cuantas son: se llenan de izquierda a derecha.
    ...[1, 2, 3].map((place) => createIcon('note', place <= count)),
    ...TREASURES.map((kind) => createIcon(kind, (treasures & treasureBit(kind)) !== 0)),
  );
}

export function createBadge(): HTMLElement {
  const badge = document.createElement('i');
  badge.className = 'score-badge';
  badge.setAttribute('role', 'img');
  return badge;
}

const describeClean = ({ hits, hitLimit, fromStart }: Outcome): string => {
  if (!fromStart) return `Desde el inicio y con ${hitLimit} golpes o menos`;
  return `${hits} ${hits === 1 ? 'golpe' : 'golpes'}, máximo ${hitLimit}`;
};

function describeExplore(treasures: number): string {
  if (treasures === ALL) return 'Los 3 coleccionables';
  const missing = TREASURES.filter((kind) => !(treasures & treasureBit(kind))).map((kind) => TREASURE_NAMES[kind]);
  return missing.length === 3 ? 'Faltan los 3 coleccionables' : `Falta${missing.length > 1 || missing[0].startsWith('los') ? 'n' : ''} ${missing.join(' y ')}`;
}

/** las tres notas del cierre, cada una con lo que pide o lo que falto. */
export function fillOutcome(root: HTMLElement, outcome: Outcome | null): void {
  root.hidden = !outcome;
  if (!outcome) return;
  const rows = [
    ['Llegar', NOTE.arrive, 'Nivel terminado'],
    ['Jugar bien', NOTE.clean, describeClean(outcome)],
    ['Explorar', NOTE.explore, describeExplore(outcome.treasures)],
  ] as const;
  root.replaceChildren(...rows.map(([name, bit, detail]) => {
    const item = document.createElement('li');
    const isOn = (outcome.notes & bit) !== 0;
    item.classList.toggle('is-on', isOn);
    item.classList.toggle('is-fresh', (outcome.fresh & bit) !== 0);
    const title = document.createElement('strong');
    title.textContent = name;
    const text = document.createElement('span');
    // ganada antes y no ahora: se aclara para que el detalle no parezca un error.
    const isOld = isOn && bit === NOTE.clean && (!outcome.fromStart || outcome.hits > outcome.hitLimit);
    text.textContent = isOld ? 'Ya la tenías' : detail;
    item.append(createIcon('note', isOn), title, text);
    item.setAttribute('aria-label', `${name}: ${isOn ? 'ganada' : 'falta'}. ${text.textContent}`);
    return item;
  }));
}
