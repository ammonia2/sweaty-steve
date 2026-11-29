// Small helpers over docx-js shared by the report and the worksheet.
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, AlignmentType, LevelFormat, HeadingLevel, ImageRun, PageBreak, Footer, PageNumber,
} = require('docx');

const FONT = 'Calibri';

// Inline markup: **bold**, *italic*, `code`.
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: 19, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}

const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 100 }, ...opts.para });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, level = 0) => new Paragraph({ numbering: { reference: 'bul', level }, children: runs(t), spacing: { after: 40 } });
const refs = [];
// A fresh numbered list each call: N() returns a function making items of that list.
function N() {
  const ref = `num${refs.length}`;
  refs.push(ref);
  return (t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60 } });
}
// Centred display line (an equation).
const EQ = (t) => new Paragraph({ alignment: AlignmentType.CENTER, children: runs(t), spacing: { before: 60, after: 100 } });
// Shaded box: yellow for placeholders, blue for hints.
const BOX = (t, fill) => new Paragraph({
  children: runs(t), spacing: { before: 80, after: 120 },
  shading: { type: ShadingType.CLEAR, color: 'auto', fill },
  border: { left: { style: BorderStyle.SINGLE, size: 12, color: fill === 'FFF4CE' ? 'C9A227' : '5B9BD5', space: 6 } },
});
const HINT = (t) => BOX('Hint: ' + t, 'E8F1FB');
const TODO = (t) => BOX(t, 'FFF4CE');
const BREAK = () => new Paragraph({ children: [new PageBreak()] });
const CAPTION = (t) => new Paragraph({ children: runs(t, { italics: true, size: 19 }), spacing: { after: 160 } });

const border = { style: BorderStyle.SINGLE, size: 4, color: 'A6A6A6' };
const borders = { top: border, bottom: border, left: border, right: border };
// rows: arrays of strings; widths: DXA per column.
function T(header, rows, widths, { size = 19, firstColBold = false, highlight = [] } = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const hl = new Set(highlight.map(([r, c]) => `${r},${c}`));
  const cell = (text, w, isHead, bold, fill) => new TableCell({
    borders, width: { size: w, type: WidthType.DXA },
    shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : (isHead ? { type: ShadingType.CLEAR, color: 'auto', fill: 'E7E6E6' } : undefined),
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ alignment: isHead || /^[−\-–0-9.+ %(),\/\[\]]+$/.test(text) ? AlignmentType.CENTER : AlignmentType.LEFT,
      children: runs(String(text), { size, bold: isHead || bold }) })],
  });
  const trs = [];
  if (header) trs.push(new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, widths[i], true)) }));
  rows.forEach((r, ri) => trs.push(new TableRow({ children: r.map((c, i) => cell(c, widths[i], false, firstColBold && i === 0, hl.has(`${ri},${i}`) ? 'FFF2CC' : undefined)) })));
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: trs });
}
const AFTER_TABLE = () => new Paragraph({ children: [], spacing: { after: 60 } });

function IMG(path, w, h, type = 'png') {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new ImageRun({ type, data: fs.readFileSync(path), transformation: { width: w, height: h } })] });
}

const TITLE = (t) => new Paragraph({ style: 'Title', children: [new TextRun(t)] });

function build(children, outPath, title) {
  const numbering = {
    config: [
      { reference: 'bul', levels: [
        { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
        { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } },
      ] },
      ...refs.map((r) => ({ reference: r, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] })),
    ],
  };
  const doc = new Document({
    title,
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 40, bold: true }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 30, bold: true, color: '1F3864' }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 25, bold: true, color: '2F5496' }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 22, bold: true, color: '2F5496' }, paragraph: { spacing: { before: 160, after: 60 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering,
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18 })] })] }) },
      children,
    }],
  });
  return Packer.toBuffer(doc).then((buf) => fs.writeFileSync(outPath, buf));
}

module.exports = { P, H1, H2, H3, B, N, EQ, HINT, TODO, BREAK, CAPTION, T, AFTER_TABLE, IMG, build, TITLE };
