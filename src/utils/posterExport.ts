import type { AestheticMode, CityModel, TimelineFrame } from '../types/gitterra';
import { formatBytes } from '../engine/filterAndScale';
import { UI_THEMES } from './uiTheme';

export interface PosterExportResult {
  width: number;
  height: number;
  filename: string;
}

interface PosterPalette {
  paper: string;
  ink: string;
  inkMuted: string;
  rule: string;
  accent: string;
  accentSecondary: string;
  viewportBorder: string;
}

const POSTER_PALETTES: Record<AestheticMode, PosterPalette> = {
  obsidian: {
    paper: '#0A0B0E',
    ink: '#F5F7FA',
    inkMuted: '#9AA4B4',
    rule: '#262B36',
    accent: '#E85D3F',
    accentSecondary: '#38BDF8',
    viewportBorder: '#303746',
  },
  gallery: {
    paper: '#EEF0F3',
    ink: '#0F1115',
    inkMuted: '#4B5260',
    rule: '#C3CAD4',
    accent: '#E85D3F',
    accentSecondary: '#376F82',
    viewportBorder: '#0F1115',
  },
  blueprint: {
    paper: '#07182E',
    ink: '#EBF6FF',
    inkMuted: '#88B4DC',
    rule: '#1F4B7A',
    accent: '#38BDF8',
    accentSecondary: '#F59E0B',
    viewportBorder: '#7DD3FC',
  },
  risograph: {
    paper: '#F5EFE0',
    ink: '#1B1D22',
    inkMuted: '#4A4D56',
    rule: '#1B1D22',
    accent: '#D9462F',
    accentSecondary: '#2347A6',
    viewportBorder: '#1B1D22',
  },
};

/**
 * Render a 3840x2160 Swiss architectural drafting poster PNG framing the 3D city snapshot.
 */
export function buildArchitecturalPosterCanvas(
  snapshotCanvas: HTMLCanvasElement,
  city: CityModel,
  frame: TimelineFrame,
  mode: AestheticMode,
  cameraAzimuthRad: number
): HTMLCanvasElement {
  const W = 3840;
  const H = 2160;
  const margin = 92;
  const titleBlockH = 336;
  const viewportX = margin;
  const viewportY = margin + 44;
  const viewportW = W - margin * 2;
  const viewportH = H - margin * 2 - titleBlockH - 44;

  const palette = POSTER_PALETTES[mode];
  const swatches = UI_THEMES[mode].archetypeSwatches;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Archival sheet background
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, W, H);

  // Subtle registration grid ticks in outer margin
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 2;
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < cols.length; i++) {
    const cx = viewportX + ((i + 0.5) / cols.length) * viewportW;
    ctx.fillText(cols[i], cx, margin * 0.58);
    if (i > 0) {
      const tx = viewportX + (i / cols.length) * viewportW;
      ctx.beginPath();
      ctx.moveTo(tx, margin - 14);
      ctx.lineTo(tx, margin + 12);
      ctx.stroke();
    }
  }

  // Outer sheet header line
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(
    `GITTERRA ARCHITECTURAL SURVEY   ·   MODE: ${mode.toUpperCase()}   ·   ORTHOGRAPHIC ISOMETRIC`,
    viewportX,
    margin + 14
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText(
    `SHEET 01 / 01   ·   3840 × 2160 PX   ·   ${new Date().toISOString().slice(0, 10)}`,
    viewportX + viewportW,
    margin + 14
  );

  // 2. Draw high-res 3D WebGL diorama cropped cleanly (cover) into viewport frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(viewportX, viewportY, viewportW, viewportH);
  ctx.clip();

  const srcAspect = snapshotCanvas.width / Math.max(snapshotCanvas.height, 1);
  const dstAspect = viewportW / viewportH;
  let drawW = viewportW;
  let drawH = viewportH;
  let drawX = viewportX;
  let drawY = viewportY;

  if (srcAspect > dstAspect) {
    drawH = viewportH;
    drawW = drawH * srcAspect;
    drawX = viewportX - (drawW - viewportW) * 0.5;
  } else {
    drawW = viewportW;
    drawH = drawW / srcAspect;
    drawY = viewportY - (drawH - viewportH) * 0.5;
  }

  ctx.drawImage(snapshotCanvas, drawX, drawY, drawW, drawH);
  ctx.restore();

  // 3. Outer Swiss drafting border + viewport divider rule
  ctx.strokeStyle = palette.viewportBorder;
  ctx.lineWidth = 4;
  ctx.strokeRect(viewportX, viewportY, viewportW, H - margin - viewportY);

  const tbY = viewportY + viewportH;
  ctx.beginPath();
  ctx.moveTo(viewportX, tbY);
  ctx.lineTo(viewportX + viewportW, tbY);
  ctx.stroke();

  // Corner technical crosshairs inside viewport
  const chLen = 28;
  const chOff = 24;
  ctx.strokeStyle = palette.inkMuted;
  ctx.lineWidth = 2;
  const corners = [
    [viewportX + chOff, viewportY + chOff],
    [viewportX + viewportW - chOff, viewportY + chOff],
    [viewportX + chOff, tbY - chOff],
    [viewportX + viewportW - chOff, tbY - chOff],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - chLen * 0.5, cy);
    ctx.lineTo(cx + chLen * 0.5, cy);
    ctx.moveTo(cx, cy - chLen * 0.5);
    ctx.lineTo(cx, cy + chLen * 0.5);
    ctx.stroke();
  }

  // 4. Swiss Bottom Title Block (4 structured columns)
  const col1W = 1280;
  const col2W = 680;
  const col3W = 1040;
  const col1X = viewportX;
  const col2X = col1X + col1W;
  const col3X = col2X + col2W;
  const col4X = col3X + col3W;
  const col4W = viewportX + viewportW - col4X;

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 2.5;
  for (const x of [col2X, col3X, col4X]) {
    ctx.beginPath();
    ctx.moveTo(x, tbY);
    ctx.lineTo(x, H - margin);
    ctx.stroke();
  }

  // --- Column 1: Repository Title & Commit Metadata ---
  const pad = 42;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.fillStyle = palette.accent;
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('REPOSITORY MONUMENT', col1X + pad, tbY + 34);

  const repoTitle = `${city.snapshot.owner} / ${city.snapshot.repo}`;
  ctx.fillStyle = palette.ink;
  ctx.font = '700 70px "Inter", sans-serif';
  let titleText = repoTitle;
  while (ctx.measureText(titleText).width > col1W - pad * 2 && titleText.length > 8) {
    titleText = titleText.slice(0, -2) + '…';
  }
  ctx.fillText(titleText, col1X + pad, tbY + 76);

  ctx.fillStyle = palette.inkMuted;
  ctx.font = '500 26px "JetBrains Mono", monospace';
  const commitDate = frame.commit.date ? frame.commit.date.slice(0, 10) : '';
  ctx.fillText(
    `BRANCH ${city.snapshot.branch}   ·   COMMIT ${frame.commit.shortSha}   ·   ${commitDate}`,
    col1X + pad,
    tbY + 186
  );

  ctx.fillStyle = palette.ink;
  ctx.font = '400 26px "Inter", sans-serif';
  let commitMsg = frame.commit.message || city.snapshot.description;
  while (ctx.measureText(commitMsg).width > col1W - pad * 2 && commitMsg.length > 12) {
    commitMsg = commitMsg.slice(0, -2) + '…';
  }
  ctx.fillText(commitMsg, col1X + pad, tbY + 236);

  // --- Column 2: Volumetric Metrics (2x2 Swiss grid) ---
  const metrics = [
    { label: 'STRUCTURES', value: `${frame.activeBuildingCount}` },
    { label: 'DISTRICTS', value: `${city.districts.length}` },
    { label: 'TRANSIT ARCS', value: `${city.transitArcs.length}` },
    { label: 'SOURCE MASS', value: formatBytes(city.totalBytes) },
  ];

  metrics.forEach((m, idx) => {
    const gx = col2X + pad + (idx % 2) * 305;
    const gy = tbY + 40 + Math.floor(idx / 2) * 138;
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '500 21px "JetBrains Mono", monospace';
    ctx.fillText(m.label, gx, gy);

    ctx.fillStyle = palette.ink;
    ctx.font = '700 54px "JetBrains Mono", monospace';
    ctx.fillText(m.value, gx, gy + 32);
  });

  // --- Column 3: Architectural Typology & Language Legend ---
  ctx.fillStyle = palette.inkMuted;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('ARCHITECTURAL TYPOLOGY & LANGUAGE DISTRIBUTION', col3X + pad, tbY + 34);

  // Proportional bar
  const barX = col3X + pad;
  const barY = tbY + 78;
  const barW = col3W - pad * 2;
  const barH = 26;
  let cursorX = barX;
  for (const stat of city.languageStats) {
    const segW = Math.max(8, stat.share * barW);
    ctx.fillStyle = swatches[stat.archetype];
    ctx.fillRect(cursorX, barY, Math.min(segW, barX + barW - cursorX), barH);
    cursorX += segW;
  }
  ctx.strokeStyle = palette.viewportBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barW, barH);

  // Legend rows (2 columns inside Col 3)
  city.languageStats.slice(0, 5).forEach((stat, idx) => {
    const lx = col3X + pad + (idx % 2) * 485;
    const ly = tbY + 134 + Math.floor(idx / 2) * 60;

    ctx.fillStyle = swatches[stat.archetype];
    ctx.fillRect(lx, ly + 4, 24, 24);
    ctx.strokeStyle = palette.viewportBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lx, ly + 4, 24, 24);

    ctx.fillStyle = palette.ink;
    ctx.font = '600 24px "Inter", sans-serif';
    ctx.fillText(stat.label, lx + 38, ly);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = '400 20px "JetBrains Mono", monospace';
    const pct = Math.round(stat.share * 100);
    ctx.fillText(`${stat.archetypeLabel} · ${stat.fileCount} (${pct}%)`, lx + 38, ly + 28);
  });

  // --- Column 4: Isometric Compass Rose & Scale Bar ---
  const compCenterX = col4X + col4W * 0.5;
  const compCenterY = tbY + 132;
  const compR = 72;

  ctx.save();
  ctx.translate(compCenterX, compCenterY);

  // Outer compass ring
  ctx.strokeStyle = palette.inkMuted;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, compR, 0, Math.PI * 2);
  ctx.stroke();

  // Isometric ellipse ring
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, compR * 0.72, compR * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rotate needle to live camera azimuth
  ctx.rotate(-cameraAzimuthRad);

  // North vermilion/accent pointer
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(0, -compR + 8);
  ctx.lineTo(13, 0);
  ctx.lineTo(-13, 0);
  ctx.closePath();
  ctx.fill();

  // South pointer
  ctx.fillStyle = palette.inkMuted;
  ctx.beginPath();
  ctx.moveTo(0, compR - 8);
  ctx.lineTo(11, 0);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();

  // East-West cross axis
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-compR + 14, 0);
  ctx.lineTo(compR - 14, 0);
  ctx.stroke();

  // N label
  ctx.fillStyle = palette.accent;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('N', 0, -compR - 10);
  ctx.restore();

  // Architectural Scale Bar below compass
  const scaleW = Math.min(440, col4W - pad * 2);
  const scaleX = col4X + (col4W - scaleW) * 0.5;
  const scaleY = tbY + 258;
  const segCount = 4;
  const segW = scaleW / segCount;

  for (let i = 0; i < segCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? palette.ink : palette.paper;
    ctx.fillRect(scaleX + i * segW, scaleY, segW, 14);
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(scaleX + i * segW, scaleY, segW, 14);
  }

  ctx.fillStyle = palette.inkMuted;
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('0', scaleX, scaleY + 22);
  ctx.textAlign = 'center';
  ctx.fillText('20M', scaleX + scaleW * 0.5, scaleY + 22);
  ctx.textAlign = 'right';
  ctx.fillText('40M · 1:100', scaleX + scaleW, scaleY + 22);

  return canvas;
}

/**
 * Download the generated 4K architectural poster canvas as a PNG file.
 */
export async function exportPosterPng(
  snapshotCanvas: HTMLCanvasElement,
  city: CityModel,
  frame: TimelineFrame,
  mode: AestheticMode,
  cameraAzimuthRad: number
): Promise<PosterExportResult> {
  const posterCanvas = buildArchitecturalPosterCanvas(
    snapshotCanvas,
    city,
    frame,
    mode,
    cameraAzimuthRad
  );

  const safeOwner = city.snapshot.owner.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeRepo = city.snapshot.repo.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `gitterra-${safeOwner}-${safeRepo}-${mode}-4k.png`;

  await new Promise<void>((resolve, reject) => {
    posterCanvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to encode 4K PNG poster'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve();
    }, 'image/png');
  });

  return { width: posterCanvas.width, height: posterCanvas.height, filename };
}
