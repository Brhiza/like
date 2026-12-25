import type {
  AiDonationResult,
  AiSponsorResult,
  DonationRecord,
  DonationsPayload,
  SponsorRecord,
  SponsorsPayload,
  UploadChannel,
} from '../types/like.js';

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export interface AuthState {
  ok: boolean;
  status: number;
  error?: string;
}

export async function checkAuth(): Promise<AuthState> {
  try {
    const res = await fetch('/api/me', { credentials: 'same-origin' });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await parseJson<{ ok?: boolean; error?: string }>(res).catch(
        () => ({} as { ok?: boolean; error?: string }),
      );
      if (data.ok === true) return { ok: true, status: res.status };
      return { ok: false, status: res.status, error: data.error || '登录状态无效' };
    }
    if (ct.includes('application/json')) {
      const data = await parseJson<{ error?: string }>(res).catch(() => ({} as { error?: string }));
      return { ok: false, status: res.status, error: data.error };
    }
    return { ok: false, status: res.status };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : '网络异常' };
  }
}

export async function login(password: string): Promise<void> {
  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJson<{ ok?: boolean; error?: string }>(res).catch(() => ({} as { error?: string }));
  if (!res.ok) throw new Error(data.error || `登录失败 (${res.status})`);
}

export async function logout(): Promise<void> {
  await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
}

export async function fetchDonations(): Promise<DonationsPayload> {
  const res = await fetch(`/data/donations.json?t=${Date.now()}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseJson<DonationsPayload>(res);
}

export async function fetchSponsors(): Promise<SponsorsPayload> {
  const res = await fetch(`/data/sponsors.json?t=${Date.now()}`, { cache: 'no-cache' });
  if (res.status === 404) return { version: 1, count: 0, total_amount: 0, sponsors: [] };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseJson<SponsorsPayload>(res);
}

export async function uploadImage(payload: {
  filename: string;
  content_base64: string;
  channel: UploadChannel;
}): Promise<string> {
  const res = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ ok?: boolean; path?: string; error?: string }>(res);
  if (!res.ok || !data.path) throw new Error(data.error || `上传失败 (${res.status})`);
  return data.path;
}

export async function aiExtractDonation(imageBase64: string, mimeType: string): Promise<AiDonationResult> {
  const res = await fetch('/api/ai/extract', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'donation',
      image_base64: imageBase64,
      mime_type: mimeType,
    }),
  });
  const data = await parseJson<{ ok?: boolean; extracted?: AiDonationResult; error?: string }>(res);
  if (!res.ok || !data.extracted) throw new Error(data.error || `AI 识别失败 (${res.status})`);
  return data.extracted;
}

export async function aiExtractSponsor(imageBase64: string, mimeType: string): Promise<AiSponsorResult> {
  const res = await fetch('/api/ai/extract', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'sponsor',
      image_base64: imageBase64,
      mime_type: mimeType,
    }),
  });
  const data = await parseJson<{ ok?: boolean; extracted?: AiSponsorResult; error?: string }>(res);
  if (!res.ok || !data.extracted) throw new Error(data.error || `AI 识别失败 (${res.status})`);
  return data.extracted;
}

export interface DonationInput {
  id?: string;
  name: string;
  project: string;
  foundation: string;
  amount: number | null;
  effect: string | null;
  date: string;
  cert_no: string;
  image: string;
}

export async function saveDonation(
  editingId: string | null,
  record: DonationInput,
): Promise<{ record?: DonationRecord; count?: number }> {
  const url = editingId ? `/api/records/${encodeURIComponent(editingId)}` : '/api/records';
  const res = await fetch(url, {
    method: editingId ? 'PUT' : 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  });
  const data = await parseJson<{ ok?: boolean; record?: DonationRecord; count?: number; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `保存失败 (${res.status})`);
  return data;
}

export async function saveDonationsBatch(records: DonationInput[]): Promise<{ added: number; count: number }> {
  const res = await fetch('/api/records', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ records }),
  });
  const data = await parseJson<{ ok?: boolean; added?: number; count?: number; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `批量保存失败 (${res.status})`);
  return { added: data.added ?? records.length, count: data.count ?? 0 };
}

export async function deleteDonation(id: string): Promise<void> {
  const res = await fetch(`/api/records/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const data = await parseJson<{ ok?: boolean; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `删除失败 (${res.status})`);
}

export interface SponsorInput {
  id?: string;
  name: string;
  amount: number;
  date: string;
  message: string | null;
}

export async function saveSponsor(
  editingId: string | null,
  sponsor: SponsorInput,
): Promise<{ sponsor?: SponsorRecord; count?: number }> {
  const url = editingId ? `/api/sponsors/${encodeURIComponent(editingId)}` : '/api/sponsors';
  const res = await fetch(url, {
    method: editingId ? 'PUT' : 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sponsor),
  });
  const data = await parseJson<{ ok?: boolean; sponsor?: SponsorRecord; count?: number; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `保存失败 (${res.status})`);
  return data;
}

export async function saveSponsorsBatch(sponsors: SponsorInput[]): Promise<{ added: number; count: number }> {
  const res = await fetch('/api/sponsors', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sponsors }),
  });
  const data = await parseJson<{ ok?: boolean; added?: number; count?: number; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `批量保存失败 (${res.status})`);
  return { added: data.added ?? sponsors.length, count: data.count ?? 0 };
}

export async function deleteSponsor(id: string): Promise<void> {
  const res = await fetch(`/api/sponsors/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const data = await parseJson<{ ok?: boolean; error?: string }>(res);
  if (!res.ok) throw new Error(data.error || `删除失败 (${res.status})`);
}
