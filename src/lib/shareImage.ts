import type { Ski, TestSession } from '../../types';

const WIDTH = 1080;
const ROW_HEIGHT = 104;
const MAX_ROWS = 8;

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
  const height = 420 + rows.length * ROW_HEIGHT + 120;
  const font = (size: number, weight = 700) => `${weight} ${size}px "DM Sans", system-ui, sans-serif`;

  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');

  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, WIDTH, height);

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
    const share = isKick ? (r.kick_score ?? 0) / 10 : 1 - (0.75 * (r.diff_cm || 0)) / maxGap;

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

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image'))), 'image/png')
  );
}

/** Opens the phone's share menu, or downloads the picture where sharing files is not supported. */
export async function shareResultImage(session: TestSession, skis: Ski[], lang: 'no' | 'en'): Promise<void> {
  const blob = await renderResultImage(session, skis, lang);
  const file = new File([blob], `godglid-${session.date}.png`, { type: 'image/png' });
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
