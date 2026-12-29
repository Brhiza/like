import { describe, expect, it } from 'vitest';
import { alignTo32, findTrailingBlankCutY } from '../preprocess.js';

function makeCanvas(width: number, height: number, fill: [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = 255;
  }
  return data;
}

function drawTextBands(
  data: Uint8ClampedArray,
  width: number,
  yStart: number,
  yEnd: number,
  ink: [number, number, number],
) {
  for (let y = yStart; y < yEnd; y += 28) {
    for (let dy = 0; dy < 12 && y + dy < yEnd; dy++) {
      for (let x = Math.floor(width * 0.15); x < Math.floor(width * 0.75); x += 4) {
        const idx = ((y + dy) * width + x) * 4;
        data[idx] = ink[0];
        data[idx + 1] = ink[1];
        data[idx + 2] = ink[2];
      }
    }
  }
}

describe('findTrailingBlankCutY', () => {
  it('crops light-mode WeChat reward screenshot trailing #EDEDED blank area', () => {
    const w = 400;
    const h = 1000;
    const data = makeCanvas(w, h, [237, 237, 237]);
    // 顶部白卡片区（0..40%）
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
      }
    }
    drawTextBands(data, w, 60, 390, [30, 30, 30]);
    // 底部 92%..96% 财付通页脚
    drawTextBands(data, w, 920, 950, [160, 160, 160]);

    const cutY = findTrailingBlankCutY(data, w, h);
    expect(cutY).toBeGreaterThanOrEqual(400);
    expect(cutY).toBeLessThanOrEqual(450);
  });

  it('crops dark-mode WeChat reward screenshot trailing #111111 blank area', () => {
    const w = 400;
    const h = 1000;
    const data = makeCanvas(w, h, [17, 17, 17]);
    drawTextBands(data, w, 50, 380, [220, 220, 220]);
    drawTextBands(data, w, 910, 950, [110, 110, 110]);

    const cutY = findTrailingBlankCutY(data, w, h);
    expect(cutY).toBeGreaterThanOrEqual(380);
    expect(cutY).toBeLessThanOrEqual(430);
  });

  it('leaves short or pre-cropped screenshots untouched', () => {
    const w = 800;
    const h = 600;
    const data = makeCanvas(w, h, [245, 245, 245]);
    drawTextBands(data, w, 40, 220, [20, 20, 20]);

    expect(findTrailingBlankCutY(data, w, h)).toBe(600);
  });

  it('leaves full-height content screenshots untouched', () => {
    const w = 400;
    const h = 1000;
    const data = makeCanvas(w, h, [255, 255, 255]);
    drawTextBands(data, w, 40, 960, [20, 20, 20]);

    expect(findTrailingBlankCutY(data, w, h)).toBe(1000);
  });
});

describe('alignTo32', () => {
  it('rounds dimensions up to the next multiple of 32', () => {
    expect(alignTo32(1)).toBe(32);
    expect(alignTo32(886)).toBe(896);
    expect(alignTo32(782)).toBe(800);
    expect(alignTo32(800)).toBe(800);
    expect(alignTo32(960)).toBe(960);
  });
});
