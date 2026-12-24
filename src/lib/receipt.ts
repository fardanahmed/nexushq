import { host } from './site.ts';

export interface Receipt {
  from: string;
  student: string;
  what: string;
  amount: string;
  method?: string;
  reference?: string;
  date: string;
  // Not filled in yet: the picture says "Example" in place of "Paid".
  example?: boolean;
}

export const receiptText = (r: Receipt) =>
  `Received ${r.amount} from ${r.student} for ${r.what}${r.method ? `, by ${r.method}` : ''}${r.reference ? `, transaction ID ${r.reference}` : ''}. ${r.date}. Thank you, ${r.from}.`.replace(
    /\u00a0/g,
    ' '
  );

// Words that fit the width. A word longer than a line is cut into pieces.
export function wrap(
  text: string,
  width: number,
  measure: (s: string) => number
) {
  const lines: string[] = [];
  let line = '';
  for (let word of text.trim().split(/\s+/)) {
    if (line && measure(`${line} ${word}`) <= width) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (measure(word) > width) {
      const letters = [...word];
      let n = letters.length;
      while (n > 1 && measure(letters.slice(0, n).join('')) > width) n--;
      lines.push(letters.slice(0, n).join(''));
      word = letters.slice(n).join('');
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

const W = 1080;
const PAD = 84;
const display = '"Gabarito Variable", "Trebuchet MS", Arial, sans-serif';
const body = '"Figtree Variable", "Segoe UI", Arial, sans-serif';
export const receiptFonts = [`700 40px ${display}`, `600 40px ${body}`];

export function drawReceipt(canvas: HTMLCanvasElement, r: Receipt) {
  const c = canvas.getContext('2d')!;
  const fold = (font: string, text: string, width: number) => {
    c.font = font;
    return wrap(text, width, (s) => c.measureText(s).width);
  };
  const nameFont = `700 64px ${display}`;
  const valueFont = `600 42px ${body}`;
  const from = fold(nameFont, r.from, W - 2 * PAD);
  const rows = (
    [
      ['Received from', r.student],
      ['For', r.what],
      ['Paid by', r.method],
      ['Transaction ID', r.reference],
      ['Date', r.date],
    ] as const
  )
    .filter(([, value]) => value)
    .map(([label, value]) => ({
      label,
      lines: fold(valueFont, value!, W - 2 * PAD - 330),
    }));
  // A long amount gets smaller letters, it never breaks.
  let size = 128;
  const amountFont = () => `700 ${size}px ${display}`;
  for (; size > 48; size -= 4) {
    c.font = amountFont();
    if (c.measureText(r.amount).width <= W - 2 * PAD) break;
  }

  const head = 200 + from.length * 72;
  const table = head + 250;
  const height =
    table + rows.reduce((h, row) => h + 56 + row.lines.length * 52, 0) + 130;

  // Changing the size clears the canvas and every setting.
  canvas.width = W;
  canvas.height = height;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, height);
  c.fillStyle = '#1f5eff';
  c.fillRect(0, 0, W, head);
  c.fillStyle = '#ffffff';
  c.font = `600 40px ${body}`;
  c.fillText('Fee receipt', PAD, 112);
  c.font = nameFont;
  from.forEach((line, i) => c.fillText(line, PAD, 200 + i * 72));

  const stamp = r.example ? 'Example' : 'Paid';
  c.font = `700 40px ${display}`;
  const wide = c.measureText(stamp).width + 64;
  c.fillStyle = r.example ? '#ffc233' : '#d9f4e8';
  c.beginPath();
  // Phones from before 2022 cannot draw round corners.
  if (c.roundRect) c.roundRect(W - PAD - wide, 64, wide, 72, 36);
  else c.rect(W - PAD - wide, 64, wide, 72);
  c.fill();
  c.fillStyle = r.example ? '#0f1b3d' : '#0b5c41';
  c.fillText(stamp, W - PAD - wide + 32, 114);

  c.fillStyle = '#0f1b3d';
  c.font = amountFont();
  c.fillText(r.amount, PAD, head + 160);

  let y = table;
  for (const { label, lines } of rows) {
    c.fillStyle = '#d8e0f0';
    c.fillRect(PAD, y, W - 2 * PAD, 3);
    c.fillStyle = '#3b4768';
    c.font = `500 36px ${body}`;
    c.fillText(label, PAD, y + 66);
    c.fillStyle = '#0f1b3d';
    c.font = valueFont;
    lines.forEach((line, i) => c.fillText(line, PAD + 330, y + 66 + i * 52));
    y += 56 + lines.length * 52;
  }
  c.fillStyle = '#d8e0f0';
  c.fillRect(PAD, y, W - 2 * PAD, 3);
  c.fillStyle = '#3b4768';
  c.font = `500 30px ${body}`;
  c.fillText(`Made with ${host()}`, PAD, y + 82);
}
