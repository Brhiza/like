import { json } from '../_lib/auth.js';
import { writeFile, listDir } from '../_lib/github.js';

const ALLOWED_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);
const ALLOWED_CHANNEL = new Set(['txgy', 'xwgc', 'other', 'uploads']);
const MAX_BYTES = 8 * 1024 * 1024; // 8MB cap
const MAX_DUP_TRIES = 50;

function sanitizeFilename(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

function withSuffix(name, n) {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return `${name}-${n}`;
  return `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
}

function detectImageFormat(bytes) {
  if (bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return 'png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (bytes.length >= 6 &&
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
    return 'gif';
  }
  if (bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'webp';
  }
  return null;
}

function decodeBase64Bytes(raw) {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) {
    return null;
  }
  try {
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { cleaned, bytes };
  } catch {
    return null;
  }
}

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: '请求格式错误' }, { status: 400 }); }
  const rawName = sanitizeFilename(body?.filename || '');
  const b64 = String(body?.content_base64 || '');
  const channel = ALLOWED_CHANNEL.has(body?.channel) ? body.channel : 'uploads';
  if (!rawName || !b64) return json({ error: '缺少 filename 或 content_base64' }, { status: 400 });

  const ext = (rawName.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return json({ error: '只允许图片格式 (png/jpg/jpeg/gif/webp)' }, { status: 400 });

  const decoded = decodeBase64Bytes(b64);
  if (!decoded) return json({ error: '图片编码无效' }, { status: 400 });
  if (decoded.bytes.length > MAX_BYTES) return json({ error: '文件过大（最大 8MB）' }, { status: 413 });

  const format = detectImageFormat(decoded.bytes);
  const expectedFormat = ext === 'jpg' ? 'jpeg' : ext;
  if (!format || format !== expectedFormat) {
    return json({ error: '文件内容与图片格式不匹配' }, { status: 400 });
  }

  const dir = `images/${channel}`;
  let finalName = rawName;
  let path = `${dir}/${finalName}`;

  try {
    const existing = await listDir(env, dir);
    if (existing.has(finalName)) {
      let resolved = false;
      for (let n = 2; n <= MAX_DUP_TRIES + 1; n++) {
        const candidate = withSuffix(rawName, n);
        if (!existing.has(candidate)) {
          finalName = candidate;
          path = `${dir}/${finalName}`;
          resolved = true;
          break;
        }
      }
      if (!resolved) {
        return json({ error: `命名冲突过多 (>${MAX_DUP_TRIES})，请检查文件名或日期` }, { status: 409 });
      }
    }

    await writeFile(env, path, decoded.cleaned, `chore: upload ${path}`);
    return json({ ok: true, path });
  } catch (e) {
    console.error('upload failed:', e);
    return json({ error: '上传失败，请稍后重试' }, { status: 500 });
  }
}
