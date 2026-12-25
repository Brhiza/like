import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

let errors = 0;

// 1. Validate donations.json
const donationsPath = path.join(ROOT, 'data/donations.json');
const donations = JSON.parse(readFileSync(donationsPath, 'utf8'));
if (!Array.isArray(donations.records)) {
  throw new Error('data/donations.json 缺少 records 数组');
}
const seenIds = new Set();
const referencedImages = new Set();
let donationSum = 0;
for (const [idx, rec] of donations.records.entries()) {
  if (!rec.id || seenIds.has(rec.id)) {
    console.error(`[donations] 第 ${idx + 1} 条 id 缺失或重复: ${rec.id}`);
    errors++;
  }
  seenIds.add(rec.id);
  if (!rec.image) {
    console.error(`[donations] ${rec.id} 缺少 image`);
    errors++;
  } else {
    referencedImages.add(rec.image);
    const imgFull = path.join(ROOT, rec.image);
    if (!existsSync(imgFull)) {
      console.error(`[donations] ${rec.id} 引用的图片不存在: ${rec.image}`);
      errors++;
    }
  }
  if (rec.amount != null) {
    const num = Number(rec.amount);
    if (!Number.isFinite(num) || num < 0) {
      console.error(`[donations] ${rec.id} 金额非法: ${rec.amount}`);
      errors++;
    } else {
      donationSum += num;
    }
  }
}

// 2. Check orphan / oversized files in images/
const diskFiles = walkFiles(path.join(ROOT, 'images'));
let totalBytes = 0;
let oversized = 0;
for (const full of diskFiles) {
  const rel = path.relative(ROOT, full).replaceAll(path.sep, '/');
  const size = statSync(full).size;
  totalBytes += size;
  if (!referencedImages.has(rel)) {
    console.error(`[images] 未被 donations.json 引用的孤儿文件: ${rel} (${fmtSize(size)})`);
    errors++;
  }
  if (size > 1024 * 1024) {
    console.warn(`[images] 提醒：文件偏大 (>1MB): ${rel} (${fmtSize(size)})`);
    oversized++;
  }
}

// 3. Validate sponsors.json
const sponsorsPath = path.join(ROOT, 'data/sponsors.json');
const sponsors = JSON.parse(readFileSync(sponsorsPath, 'utf8'));
if (!Array.isArray(sponsors.sponsors)) {
  throw new Error('data/sponsors.json 缺少 sponsors 数组');
}
const seenSpIds = new Set();
let sponsorSum = 0;
for (const [idx, sp] of sponsors.sponsors.entries()) {
  if (!sp.id || seenSpIds.has(sp.id)) {
    console.error(`[sponsors] 第 ${idx + 1} 条 id 缺失或重复: ${sp.id}`);
    errors++;
  }
  seenSpIds.add(sp.id);
  const amount = Number(sp.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    console.error(`[sponsors] ${sp.id} 金额非法: ${sp.amount}`);
    errors++;
  } else {
    sponsorSum += amount;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(sp.date || ''))) {
    console.error(`[sponsors] ${sp.id} 日期非法: ${sp.date}`);
    errors++;
  }
}

const declaredDonationSum = Number(donations.total_amount);
if (Math.abs(declaredDonationSum - donationSum) > 0.05) {
  console.warn(
    `[donations] 汇总金额与明细之和存在差异: total_amount=${declaredDonationSum}, sum=${donationSum.toFixed(2)}`,
  );
}
const declaredSponsorSum = Number(sponsors.total_amount);
if (Math.abs(declaredSponsorSum - sponsorSum) > 0.05) {
  console.warn(
    `[sponsors] 汇总金额与明细之和存在差异: total_amount=${declaredSponsorSum}, sum=${sponsorSum.toFixed(2)}`,
  );
}

console.log(
  `[verify-data] donations=${donations.records.length} (¥${donationSum.toFixed(2)}), ` +
    `sponsors=${sponsors.sponsors.length} (¥${sponsorSum.toFixed(2)}), ` +
    `images=${diskFiles.length} (${fmtSize(totalBytes)}, >1MB=${oversized}), errors=${errors}`,
);

if (errors > 0) process.exit(1);
