import { describe, expect, it } from 'vitest';
import { splitIntoLineImages, type ImageLike } from '../splitIntoLineImages.js';

class MockImageRaw implements ImageLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;

  constructor({ data, width, height }: ImageLike) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
}

function fillRect(
  img: MockImageRaw,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  g = r,
  b = r,
) {
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      const off = (y * img.width + x) * 4;
      img.data[off] = r;
      img.data[off + 1] = g;
      img.data[off + 2] = b;
      img.data[off + 3] = 255;
    }
  }
}

describe('splitIntoLineImages', () => {
  it('detects horizontal text blocks, ignores tiny noise, unclips and crops source image', async () => {
    const mask = new MockImageRaw({
      data: new Uint8ClampedArray(100 * 80 * 4),
      width: 100,
      height: 80,
    });
    const source = new MockImageRaw({
      data: new Uint8ClampedArray(200 * 160 * 4),
      width: 200,
      height: 160,
    });

    // 2x2 小噪点应被过滤
    fillRect(mask, 2, 2, 4, 4, 255);
    // 两个水平文本块
    fillRect(mask, 10, 12, 60, 22, 255);
    fillRect(mask, 14, 42, 74, 52, 255);

    // 在源图对应位置写入识别色值，校验裁切坐标准确
    fillRect(source, 20, 24, 120, 44, 12, 34, 56);
    fillRect(source, 28, 84, 148, 104, 78, 90, 12);

    const lines = await splitIntoLineImages(mask, source);
    expect(lines).toHaveLength(2);

    const [first, second] = lines.sort((a, b) => a.box[0][1] - b.box[0][1]);
    expect(first.image).toBeInstanceOf(MockImageRaw);
    expect(first.box[0][0]).toBeLessThan(20);
    expect(first.box[0][1]).toBeLessThan(24);
    expect(first.box[2][0]).toBeGreaterThan(120);
    expect(first.box[2][1]).toBeGreaterThan(44);
    expect(first.image.width).toBe(first.box[2][0] - first.box[0][0]);
    expect(first.image.height).toBe(first.box[2][1] - first.box[0][1]);

    // 确认源图内部像素被准确拷贝
    const sampleX = 30 - first.box[0][0];
    const sampleY = 30 - first.box[0][1];
    const off = (sampleY * first.image.width + sampleX) * 4;
    expect([first.image.data[off], first.image.data[off + 1], first.image.data[off + 2]]).toEqual([
      12, 34, 56,
    ]);

    expect(second.box[0][1]).toBeLessThan(84);
    expect(second.box[2][1]).toBeGreaterThan(104);
  });

  it('rotates tall vertical crops 90 degrees', async () => {
    const mask = new MockImageRaw({
      data: new Uint8ClampedArray(60 * 100 * 4),
      width: 60,
      height: 100,
    });
    const source = new MockImageRaw({
      data: new Uint8ClampedArray(60 * 100 * 4),
      width: 60,
      height: 100,
    });
    fillRect(mask, 20, 10, 28, 70, 255);
    fillRect(source, 20, 10, 28, 70, 200, 100, 50);

    const lines = await splitIntoLineImages(mask, source);
    expect(lines).toHaveLength(1);
    expect(lines[0].image.width).toBeGreaterThan(lines[0].image.height);
  });

  it('returns empty array for empty mask', async () => {
    const mask = new MockImageRaw({
      data: new Uint8ClampedArray(32 * 32 * 4),
      width: 32,
      height: 32,
    });
    const lines = await splitIntoLineImages(mask, mask);
    expect(lines).toEqual([]);
  });
});
