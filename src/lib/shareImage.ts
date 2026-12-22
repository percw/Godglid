import type { Ski, TestSession } from '../../types';
import type { SeasonSummary } from './season';
import { filledColumns, type MapColumn, type SkiMapRow } from './skiMap';

const WIDTH = 1080;
const ROW_HEIGHT = 104;
const MAX_ROWS = 8;

const font = (size: number, weight = 700) => `${weight} ${size}px "DM Sans", system-ui, sans-serif`;

async function createCanvas(height: number) {
  // On a weak signal the web fonts may never arrive; the phone's own font works too
  await Promise.race([document.fonts?.ready, new Promise((resolve) => setTimeout(resolve, 1500))]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, WIDTH, height);
  return { canvas, ctx };
}

/** Not canvas.toBlob: Chromium sometimes never calls back, and the share button then does nothing. */
function toPng(canvas: HTMLCanvasElement): Blob {
  const binary = atob(canvas.toDataURL('image/png').split(',')[1]);
  return new Blob([Uint8Array.from(binary, (char) => char.charCodeAt(0))], { type: 'image/png' });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** Draws the result as a picture that can be posted in a group chat. */
export async function renderResultImage(session: TestSession, skis: Ski[], lang: 'no' | 'en'): Promise<Blob> {
  const tx = (no: string, en: string) => (lang === 'no' ? no : en);
  const isKick = session.protocol === 'Kick' && session.session_type !== 'Product';
  const rows = [...session.results].sort((a, b) => a.rank - b.rank).slice(0, MAX_ROWS);
  const height = 320 + rows.length * ROW_HEIGHT + 130;
  const { canvas, ctx } = await createCanvas(height);

  ctx.fillStyle = '#00D2FF';
  ctx.font = font(34);
  const kind =
    session.session_type === 'Product'
      ? {
          Structure: tx('Strukturtest', 'Structure test'),
          Paraffin: tx('Glidertest', 'Glide wax test'),
          Topping: tx('Toppingtest', 'Topping test'),
          Other: tx('Produkttest', 'Product test'),
        }[session.product_category || 'Other']
      : isKick
      ? tx('Festetest', 'Kick test')
      : tx('Glidtest', 'Glide test');
  ctx.fillText(kind, 64, 100);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = font(76, 800);
  ctx.fillText(fitText(ctx, session.location, WIDTH - 128), 64, 195);

  const number = (n: number) => n.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB');
  const conditions = [
    new Date(`${session.date}T12:00:00`).toLocaleDateString(lang === 'no' ? 'nb-NO' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    session.air_temp !== null ? `${tx('luft', 'air')} ${number(session.air_temp)} °C` : '',
    session.snow_temp !== null ? `${tx('snø', 'snow')} ${number(session.snow_temp)} °C` : '',
  ].filter(Boolean);
  ctx.fillStyle = '#94A3B8';
  ctx.font = font(34, 500);
  ctx.fillText(fitText(ctx, conditions.join('  ·  '), WIDTH - 128), 64, 255);

  const maxGap = Math.max(1, ...rows.map((r) => r.diff_cm || 0));
  rows.forEach((r, i) => {
    const y = 320 + i * ROW_HEIGHT;
    const ski = skis.find((s) => s.id === r.ski_id);
    const name = session.session_type === 'Product' ? r.product_name || `#${r.bib}` : ski?.nickname || `#${r.ski_id}`;
    const share = isKick ? (r.kick_score ?? 0) / 10 : r.diff_cm ? 0.8 - (0.55 * r.diff_cm) / maxGap : 1;

    ctx.fillStyle = '#161F30';
    roundRect(ctx, 64, y, WIDTH - 128, ROW_HEIGHT - 16, 20);
    ctx.fillStyle = i === 0 ? '#0066FF' : '#22304A';
    roundRect(ctx, 64, y, Math.max(40, (WIDTH - 128) * share), ROW_HEIGHT - 16, 20);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = font(42, 800);
    ctx.fillText(`${i + 1}`, 92, y + 58);
    ctx.fillText(fitText(ctx, name, 560), 160, y + 58);
    ctx.textAlign = 'right';
    ctx.font = font(38);
    ctx.fillText(
      isKick
        ? `${r.kick_score ?? '–'}/10`
        : r.diff_cm
        ? `+${number(r.diff_cm)} cm`
        : tx('Best', 'Best'),
      WIDTH - 96,
      y + 57
    );
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = '#94A3B8';
  ctx.font = font(30, 500);
  ctx.fillText(tx('Testet med GodGlid, gratis for alle', 'Tested with GodGlid, free for everyone'), 64, height - 60);

  return toPng(canvas);
}

/** The season on one tall picture, sized for a phone story. */
export async function renderSeasonImage(season: SeasonSummary, skis: Ski[], lang: 'no' | 'en'): Promise<Blob> {
  const tx = (no: string, en: string) => (lang === 'no' ? no : en);
  const name = (id: string) => skis.find((s) => s.id === id)?.nickname || `#${id}`;
  const number = (n: number) => n.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB');
  const height = 1920;
  const { canvas, ctx } = await createCanvas(height);
  const line = (text: string, y: number, size: number, color: string, weight = 700, x = 80, maxWidth = WIDTH - 160) => {
    ctx.fillStyle = color;
    ctx.font = font(size, weight);
    ctx.fillText(fitText(ctx, text, maxWidth), x, y);
  };

  line('GodGlid', 150, 44, '#00D2FF', 800);
  line(tx('Sesongen din', 'Your season'), 280, 110, '#FFFFFF', 800);
  line(`${season.startYear}/${String(season.startYear + 1).slice(2)}`, 350, 48, '#94A3B8', 500);

  const stats: [number, string][] = [
    [season.tests, season.tests === 1 ? tx('test', 'test') : tx('tester', 'tests')],
    [season.pairs, tx('par testet', 'pairs tested')],
    [season.places, season.places === 1 ? tx('sted', 'place') : tx('steder', 'places')],
  ];
  stats.forEach(([value, label], i) => {
    line(String(value), 560, 130, '#FFFFFF', 800, 80 + i * 315, 290);
    line(label, 620, 38, '#94A3B8', 500, 80 + i * 315, 290);
  });

  if (season.topSki) {
    ctx.fillStyle = '#0066FF';
    roundRect(ctx, 64, 740, WIDTH - 128, 430, 48);
    line(tx('Sesongens ski', 'Skis of the season'), 830, 42, '#FFFFFF', 700, 120, WIDTH - 240);
    line(name(season.topSki.id), 1000, 150, '#FFFFFF', 800, 120, WIDTH - 240);
    line(
      tx(
        `Vant ${season.topSki.wins} av ${season.topSki.tests} glidtester`,
        `Won ${season.topSki.wins} of ${season.topSki.tests} glide tests`
      ),
      1100,
      44,
      '#FFFFFF',
      500,
      120,
      WIDTH - 240
    );
  }

  let y = season.topSki ? 1300 : 800;
  const fact = (label: string, value: string) => {
    line(label, y, 38, '#94A3B8', 500);
    line(value, y + 70, 56, '#FFFFFF', 800);
    y += 200;
  };
  if (season.closest) {
    const { winner, loser, gapCm } = season.closest;
    fact(
      tx('Jevneste oppgjør', 'Closest battle'),
      tx(`${name(winner)} slo ${name(loser)} med ${number(gapCm)} cm`, `${name(winner)} beat ${name(loser)} by ${number(gapCm)} cm`)
    );
  }
  if (season.coldest) {
    fact(tx('Kaldeste test', 'Coldest test'), `${number(season.coldest.temp)} °C, ${season.coldest.location}`);
  }
  line(tx('Testet med GodGlid, gratis for alle', 'Tested with GodGlid, free for everyone'), height - 90, 34, '#94A3B8', 500);

  return toPng(canvas);
}

/** The ski map as a card to keep on the phone or print for the wax room. */
export async function renderSkiMapImage(rows: SkiMapRow[], skis: Ski[], lang: 'no' | 'en'): Promise<Blob> {
  const tx = (no: string, en: string) => (lang === 'no' ? no : en);
  const columns = filledColumns(rows);
  const titles: Record<MapColumn, string> = {
    skate: tx('Skøyting', 'Skate'),
    classic: tx('Klassisk', 'Classic'),
    structure: tx('Struktur', 'Structure'),
  };
  const height = 360 + rows.length * ROW_HEIGHT + 150;
  const { canvas, ctx } = await createCanvas(height);
  // Structure names are longer than pair names
  const share = (column: MapColumn) => (column === 'structure' ? 1.7 : 1);
  const unit = (WIDTH - 128 - 210) / columns.reduce((sum, column) => sum + share(column), 0);
  const columnWidth = (i: number) => unit * share(columns[i]);
  const columnX = (i: number) => 64 + 210 + columns.slice(0, i).reduce((sum, column) => sum + unit * share(column), 0);
  const line = (text: string, x: number, y: number, size: number, color: string, weight: number, maxWidth: number) => {
    ctx.fillStyle = color;
    ctx.font = font(size, weight);
    ctx.fillText(fitText(ctx, text, maxWidth), x, y);
  };

  line('GodGlid', 64, 100, 34, '#00D2FF', 700, WIDTH - 128);
  line(tx('Skikartet mitt', 'My ski map'), 64, 195, 76, '#FFFFFF', 800, WIDTH - 128);
  columns.forEach((column, i) => line(titles[column], columnX(i), 310, 34, '#94A3B8', 500, columnWidth(i) - 24));

  rows.forEach((row, i) => {
    const y = 340 + i * ROW_HEIGHT;
    ctx.fillStyle = '#161F30';
    roundRect(ctx, 64, y, WIDTH - 128, ROW_HEIGHT - 16, 20);
    line(`${row.temp > 0 ? '+' : ''}${String(row.temp).replace('-', '−')} °C`, 92, y + 58, 38, '#FFFFFF', 700, 170);
    columns.forEach((column, c) => {
      const cell = row[column];
      const name = !cell
        ? '–'
        : column === 'structure'
        ? cell.id
        : skis.find((s) => s.id === cell.id)?.nickname || `#${cell.id}`;
      const color = !cell ? '#94A3B8' : cell.unsure ? '#FFFFFF' : '#00D2FF';
      const weight = cell && !cell.unsure ? 800 : 500;
      const mark = cell?.unsure ? ' ?' : '';
      let size = 38;
      do ctx.font = font(size, weight);
      while (ctx.measureText(name + mark).width > columnWidth(c) - 24 && (size -= 2) > 26);
      ctx.fillStyle = color;
      ctx.fillText(fitText(ctx, name, columnWidth(c) - 24 - ctx.measureText(mark).width) + mark, columnX(c), y + 58);
    });
  });
  line(
    tx('? = trenger flere tester. Laget med GodGlid, gratis for alle', '? = needs more tests. Made with GodGlid, free for everyone'),
    64,
    height - 60,
    30,
    '#94A3B8',
    500,
    WIDTH - 128
  );
  return toPng(canvas);
}

/** Opens the phone's share menu, or downloads the picture where sharing files is not supported. */
export async function shareImage(blob: Blob, fileName: string): Promise<void> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') throw err;
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
