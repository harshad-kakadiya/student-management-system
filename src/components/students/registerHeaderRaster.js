import { createElement } from 'react';
import RegisterHeader, { HEADER_H, HEADER_W } from './RegisterHeader.jsx';
import { REGISTER_BRAND } from '../../config/brand.js';

const FONT_URL = '/fonts/league-spartan-latin.woff2';
const dataUrlCache = new Map();

export async function getAssetDataUrl(url) {
  if (dataUrlCache.has(url)) return dataUrlCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  const blob = await res.blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  dataUrlCache.set(url, dataUrl);
  return dataUrl;
}

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/**
 * Rasterises the exact same SVG letterhead that the preview shows (fonts + logo embedded),
 * so Print / Download PDFs match the on-screen design pixel for pixel.
 * Returns { dataUrl, width, height }.
 */
export async function renderHeaderPng({ brand = REGISTER_BRAND, scale = 3 } = {}) {
  const { renderToStaticMarkup } = await import('react-dom/server');

  let logoHref = brand.logoUrl;
  try {
    logoHref = await getAssetDataUrl(brand.logoUrl);
  } catch {
    /* header still renders without the bitmap logo */
  }

  let fontCss = '';
  try {
    const fontData = await getAssetDataUrl(FONT_URL);
    fontCss = `@font-face{font-family:'League Spartan';font-style:normal;font-weight:500 800;src:url(${fontData}) format('woff2');}`;
  } catch {
    /* falls back to system sans-serif */
  }

  const markup = renderToStaticMarkup(
    createElement(RegisterHeader, { brand, logoHref, width: HEADER_W, height: HEADER_H }),
  );
  const withFont = markup.replace('>', `><style>${fontCss}</style>`);
  const svgUrl = URL.createObjectURL(new Blob([withFont], { type: 'image/svg+xml;charset=utf-8' }));

  try {
    const img = await loadImage(svgUrl);
    const w = Math.round(HEADER_W * scale);
    const h = Math.round(HEADER_H * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    // First pass lets the embedded font decode; second pass is the keeper.
    ctx.drawImage(img, 0, 0, w, h);
    await new Promise((r) => setTimeout(r, 60));
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { dataUrl: canvas.toDataURL('image/png'), width: w, height: h };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
