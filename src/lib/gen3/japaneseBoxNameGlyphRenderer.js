import { JAPANESE_CHAR_MAP } from '../../data/gen3CharMap.js';

const GLYPH_WIDTH = 8;
const GLYPH_HEIGHT = 16;
const GLYPH_COLUMNS = 16;
const imageSource = new URL('../../data/japaneseNormalFont.png', import.meta.url).href;
let imagePromise;
let pixelSource;

function loadJapaneseFontImage() {
  if (imagePromise) return imagePromise;
  imagePromise = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The Japanese Gen 3 glyph sheet could not be loaded.'));
    image.src = imageSource;
  });
  return imagePromise;
}

function getPixelSource(image) {
  if (pixelSource) return pixelSource;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  pixelSource = {
    width: canvas.width,
    data: imageData.data,
    background: Array.from(imageData.data.slice(0, 4)),
  };
  return pixelSource;
}

function isBackgroundPixel(source, offset) {
  return source.data[offset] === source.background[0]
    && source.data[offset + 1] === source.background[1]
    && source.data[offset + 2] === source.background[2]
    && source.data[offset + 3] === source.background[3];
}

function isPrimaryGlyphPixel(source, offset) {
  return source.data[offset] <= 100
    && source.data[offset + 1] <= 100
    && source.data[offset + 2] <= 100;
}

function drawGlyph(context, source, glyphIndex, outputX, scale) {
  const sourceX = (glyphIndex % GLYPH_COLUMNS) * GLYPH_WIDTH;
  const sourceY = Math.floor(glyphIndex / GLYPH_COLUMNS) * GLYPH_HEIGHT;

  for (let y = 0; y < GLYPH_HEIGHT; y += 1) {
    for (let x = 0; x < GLYPH_WIDTH; x += 1) {
      const offset = (((sourceY + y) * source.width) + sourceX + x) * 4;
      if (source.data[offset + 3] === 0 || isBackgroundPixel(source, offset) || !isPrimaryGlyphPixel(source, offset)) continue;
      context.fillStyle = '#000';
      context.fillRect(outputX + (x * scale), y * scale, scale, scale);
    }
  }
}

export async function renderJapaneseBoxNameGlyphPreview(canvas, text) {
  if (!canvas) return;
  const glyphs = Array.from(String(text || ''), character => JAPANESE_CHAR_MAP[character]);
  if (glyphs.some(glyphIndex => glyphIndex === undefined)) {
    throw new Error('The Japanese box name contains a character outside the Japanese Gen 3 font.');
  }

  const image = await loadJapaneseFontImage();
  const source = getPixelSource(image);
  const pixelRatio = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor(2 * pixelRatio));
  canvas.width = Math.max(1, glyphs.length * GLYPH_WIDTH * scale);
  canvas.height = GLYPH_HEIGHT * scale;
  canvas.style.width = `${canvas.width / pixelRatio}px`;
  canvas.style.height = `${canvas.height / pixelRatio}px`;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  glyphs.forEach((glyphIndex, index) => {
    drawGlyph(context, source, glyphIndex, index * GLYPH_WIDTH * scale, scale);
  });
}

export function renderJapaneseBoxNameGlyphPreviews(root = document) {
  const previews = [...root.querySelectorAll('.japanese-code-glyph-canvas[data-japanese-glyph-text]')];
  return Promise.all(previews.map(canvas => renderJapaneseBoxNameGlyphPreview(
    canvas,
    canvas.dataset.japaneseGlyphText,
  ).catch(() => {
    canvas.closest('.japanese-code-glyph-preview')?.remove();
  })));
}
