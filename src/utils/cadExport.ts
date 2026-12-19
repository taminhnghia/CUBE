export interface CadSpec {
  code: string;
  title: string;
  width: number;
  depth: number;
  height: number;
  floors: number;
  architectLead?: string;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return [
    '0', 'LINE',
    '8', layer,
    '10', x1.toFixed(3),
    '20', y1.toFixed(3),
    '30', '0.0',
    '11', x2.toFixed(3),
    '21', y2.toFixed(3),
    '31', '0.0',
  ].join('\n');
}

function dxfText(layer: string, x: number, y: number, h: number, text: string): string {
  const safe = text.replace(/[^\x20-\x7E]/g, ' ');
  return [
    '0', 'TEXT',
    '8', layer,
    '10', x.toFixed(3),
    '20', y.toFixed(3),
    '30', '0.0',
    '40', h.toFixed(3),
    '1', safe,
  ].join('\n');
}

export function exportProjectDxf(spec: CadSpec) {
  const w = Math.max(8, spec.width);
  const d = Math.max(6, spec.depth);
  const wallT = 0.25;
  const entities: string[] = [];

  // Outer structural slab perimeter
  entities.push(dxfLine('SLAB', 0, 0, w, 0));
  entities.push(dxfLine('SLAB', w, 0, w, d));
  entities.push(dxfLine('SLAB', w, d, 0, d));
  entities.push(dxfLine('SLAB', 0, d, 0, 0));

  // Inner wall envelope
  entities.push(dxfLine('WALLS', wallT, wallT, w - wallT, wallT));
  entities.push(dxfLine('WALLS', w - wallT, wallT, w - wallT, d - wallT));
  entities.push(dxfLine('WALLS', w - wallT, d - wallT, wallT, d - wallT));
  entities.push(dxfLine('WALLS', wallT, d - wallT, wallT, wallT));

  // Cantilevered upper floor outline offset
  const ox = w * 0.14;
  entities.push(dxfLine('CANTILEVER', ox, d * 0.25, w + 1.8, d * 0.25));
  entities.push(dxfLine('CANTILEVER', w + 1.8, d * 0.25, w + 1.8, d + 1.4));
  entities.push(dxfLine('CANTILEVER', w + 1.8, d + 1.4, ox, d + 1.4));
  entities.push(dxfLine('CANTILEVER', ox, d + 1.4, ox, d * 0.25));

  // Structural column grid lines
  const gridCols = 4;
  for (let i = 0; i <= gridCols; i++) {
    const gx = (w / gridCols) * i;
    entities.push(dxfLine('GRID', gx, -1.8, gx, d + 2.4));
    entities.push(dxfText('TEXT', gx - 0.2, d + 2.6, 0.45, String.fromCharCode(65 + i)));
  }

  // Internal zoning partitions
  entities.push(dxfLine('WALLS', w * 0.42, wallT, w * 0.42, d * 0.62));
  entities.push(dxfLine('WALLS', w * 0.42, d * 0.62, w - wallT, d * 0.62));
  entities.push(dxfLine('GLAZING', w * 0.1, 0, w * 0.9, 0));

  // Infinity reflecting pool apron
  entities.push(dxfLine('POOL', 0, -4.2, w * 0.72, -4.2));
  entities.push(dxfLine('POOL', w * 0.72, -4.2, w * 0.72, -0.4));
  entities.push(dxfLine('POOL', 0, -4.2, 0, -0.4));
  entities.push(dxfLine('POOL', 0, -0.4, w * 0.72, -0.4));
  entities.push(dxfText('TEXT', w * 0.24, -2.5, 0.42, 'REFLECTING POOL'));

  // Titleblock & dimensions
  entities.push(dxfText('TEXT', 0, -6.2, 0.65, `CUBIC ARCHITECTURE  |  ${spec.code}`));
  entities.push(
    dxfText(
      'TEXT',
      0,
      -7.2,
      0.42,
      `${spec.width}m x ${spec.depth}m x ${spec.height}m  |  ${spec.floors} FL  |  UNIT: METERS`,
    ),
  );
  entities.push(dxfText('DIM', w * 0.4, -0.95, 0.4, `${w.toFixed(1)} m`));
  entities.push(dxfText('DIM', -1.8, d * 0.5, 0.4, `${d.toFixed(1)} m`));

  const dxf = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER',
    '1', 'AC1009',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    ...entities,
    '0', 'ENDSEC',
    '0', 'EOF',
    '',
  ].join('\n');

  triggerDownload(`${spec.code}_plan.dxf`, dxf, 'application/dxf');
}

export function exportProjectSvgPlan(spec: CadSpec) {
  const pad = 64;
  const scale = 24;
  const w = spec.width * scale;
  const d = spec.depth * scale;
  const svgW = w + pad * 2;
  const svgH = d + pad * 2 + 110;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}">
  <rect width="100%" height="100%" fill="#F6F5F2"/>
  <g stroke="#CFCBC2" stroke-width="0.7" stroke-dasharray="4 4">
    <line x1="${pad}" y1="${pad - 24}" x2="${pad}" y2="${pad + d + 20}"/>
    <line x1="${pad + w * 0.33}" y1="${pad - 24}" x2="${pad + w * 0.33}" y2="${pad + d + 20}"/>
    <line x1="${pad + w * 0.66}" y1="${pad - 24}" x2="${pad + w * 0.66}" y2="${pad + d + 20}"/>
    <line x1="${pad + w}" y1="${pad - 24}" x2="${pad + w}" y2="${pad + d + 20}"/>
  </g>
  <rect x="${pad}" y="${pad}" width="${w}" height="${d}" fill="#FFFFFF" stroke="#141517" stroke-width="3"/>
  <rect x="${pad + 8}" y="${pad + 8}" width="${w - 16}" height="${d - 16}" fill="none" stroke="#141517" stroke-width="1"/>
  <line x1="${pad + w * 0.42}" y1="${pad}" x2="${pad + w * 0.42}" y2="${pad + d * 0.62}" stroke="#141517" stroke-width="2.5"/>
  <line x1="${pad + w * 0.42}" y1="${pad + d * 0.62}" x2="${pad + w}" y2="${pad + d * 0.62}" stroke="#141517" stroke-width="2.5"/>
  <rect x="${pad + w * 0.1}" y="${pad + d - 6}" width="${w * 0.8}" height="10" fill="#6D8591" fill-opacity="0.35" stroke="#6D8591" stroke-width="1.2"/>
  <rect x="${pad}" y="${pad + d + 16}" width="${w * 0.72}" height="44" fill="#BBD0D6" fill-opacity="0.45" stroke="#5D7B86" stroke-width="1"/>
  <text x="${pad}" y="${svgH - 22}" font-family="monospace" font-size="13" fill="#141517">CUBIC ARCHITECTURE  |  ${spec.code}  |  ${spec.width}m x ${spec.depth}m x ${spec.height}m (${spec.floors} FL)</text>
</svg>`;
  triggerDownload(`${spec.code}_blueprint.svg`, svg, 'image/svg+xml');
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  triggerDownload(filename, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
}
