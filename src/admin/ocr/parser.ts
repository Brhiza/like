import type { AiDonationResult, AiSponsorResult } from '../../types/like.js';
import type { OcrLine } from './engine.js';

export interface OcrRow {
  cy: number;
  y1: number;
  y2: number;
  height: number;
  items: OcrLine[];
  text: string;
}

const SPONSOR_STATUS_NOISE = /^(已存入零钱|已收款|收款成功|支付成功|转账成功|微信支付|微信赞赏|赞赏码|赞赏详情|账单详情|交易详情|对方已收钱|全部账单|联系收款方|对此订单有疑惑|常见问题|开发票|删除|完成|返回|分享|查看|汇总|收益|收款记录|扫码赞赏|本服务由财付通提供)$/;
const EMPTY_VALUE_NOISE = /^(无|暂无|未填写|未备注|添加备注|点击添加备注|—|-|--|–|\/)$/;
const ANON_NAMES = new Set(['微信用户', '匿名', '匿名用户', '微信好友', '未知']);

export function groupOcrRows(lines: OcrLine[]): OcrRow[] {
  const valid = lines
    .map((l) => ({ ...l, text: l.text.trim() }))
    .filter((l) => l.text.length > 0)
    .sort((a, b) => a.cy - b.cy || a.x1 - b.x1);

  const rows: OcrRow[] = [];
  for (const line of valid) {
    let best: OcrRow | null = null;
    let bestDist = Infinity;
    for (const row of rows) {
      const overlap = Math.min(row.y2, line.y2) - Math.max(row.y1, line.y1);
      const minH = Math.max(1, Math.min(row.height, line.height));
      const centerDist = Math.abs(row.cy - line.cy);
      if (overlap > minH * 0.45 || centerDist < minH * 0.55) {
        if (centerDist < bestDist) {
          bestDist = centerDist;
          best = row;
        }
      }
    }
    if (!best) {
      rows.push({
        cy: line.cy,
        y1: line.y1,
        y2: line.y2,
        height: line.height,
        items: [line],
        text: line.text,
      });
    } else {
      best.items.push(line);
      best.y1 = Math.min(best.y1, line.y1);
      best.y2 = Math.max(best.y2, line.y2);
      best.height = Math.max(1, best.y2 - best.y1);
      best.cy = best.items.reduce((s, it) => s + it.cy, 0) / best.items.length;
    }
  }

  for (const row of rows) {
    row.items.sort((a, b) => a.x1 - b.x1);
    row.text = row.items.map((it) => it.text).join(' ').replace(/\s+/g, ' ').trim();
  }
  rows.sort((a, b) => a.cy - b.cy);
  return rows;
}

function normalizeDate(text: string): string | null {
  const full = text.match(/(20[1-3]\d)\s*(?:年|[./-])\s*(\d{1,2})\s*(?:月|用|[./-])\s*(\d{1,2})\s*日?/);
  if (full) {
    const y = full[1];
    const m = Number(full[2]);
    const d = Number(full[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const md = text.match(/(\d{1,2})\s*(?:月|用)\s*(\d{1,2})\s*日/);
  if (md) {
    const m = Number(md[1]);
    const d = Number(md[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const y = new Date().getFullYear();
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return null;
}

function dateFromCertNo(certNo: string | null): string | null {
  if (!certNo) return null;
  const m = certNo.match(/^(20[1-3]\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[,，\s]/g, '');
  const m = cleaned.match(/[+＋]?(?:[¥￥]|RMB)?(\d{1,7}(?:\.\d{1,2})?)元?/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) return null;
  return Number(num.toFixed(2));
}

interface KeyValueMatch {
  rowIdx: number;
  value: string;
  valueX1: number;
  mergedInline: boolean;
}

function matchKeyValueAll(
  rows: OcrRow[],
  keyPattern: RegExp,
  allowNoSpace = false,
): KeyValueMatch[] {
  const exactKeyRe = new RegExp(`^(?:${keyPattern.source})$`);
  const inlineKeyRe = allowNoSpace
    ? new RegExp(`^(?:${keyPattern.source})[:：\\s]*(.+)$`)
    : new RegExp(`^(?:${keyPattern.source})\\s*[:：\\s]+(.+)$`);
  const matches: KeyValueMatch[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let matchedInRow = false;
    // 1) 同一行多框：左侧框为键，右侧其余框合并为值
    for (let j = 0; j < row.items.length; j++) {
      const cell = row.items[j].text.replace(/[:：\s]+$/g, '');
      if (exactKeyRe.test(cell)) {
        const rest = row.items.slice(j + 1);
        if (rest.length > 0) {
          const val = rest.map((x) => x.text).join(' ').replace(/^[:：\s]+/, '').trim();
          if (val) {
            matches.push({ rowIdx: i, value: val, valueX1: rest[0].x1, mergedInline: false });
            matchedInRow = true;
            break;
          }
        }
      }
    }
    if (matchedInRow) continue;
    // 2) 单个框内自带 “键 值” 或 “键：值”
    const inline = row.text.match(inlineKeyRe);
    if (inline && inline[1]?.trim()) {
      matches.push({
        rowIdx: i,
        value: inline[1].trim(),
        valueX1: row.items[0]?.x1 ?? 0,
        mergedInline: true,
      });
    }
  }
  return matches;
}

function cleanSponsorName(raw: string | null): string | null {
  if (!raw) return null;
  const s = raw
    .replace(/^赞赏码\s*[-—–]\s*来自\s*/, '')
    .replace(/^来自\s*[:：]?\s*/, '')
    .replace(/\s*(?:赞赏了你|的赞赏|向你付款|给你转账).*$/, '')
    .replace(/^[:：\s]+|[:：\s]+$/g, '')
    .trim();
  if (!s || SPONSOR_STATUS_NOISE.test(s) || EMPTY_VALUE_NOISE.test(s)) return null;
  if (/^\d{4,}$/.test(s) || /[¥￥]/.test(s)) return null;
  if (ANON_NAMES.has(s)) return '匿名';
  return s.slice(0, 30);
}

function cleanSponsorMessage(raw: string | null): string | null {
  if (!raw) return null;
  const s = raw.replace(/^[:：\s]+|[:：\s]+$/g, '').trim();
  if (!s || EMPTY_VALUE_NOISE.test(s) || SPONSOR_STATUS_NOISE.test(s)) return null;
  return s.slice(0, 120);
}

export function parseSponsorOcr(lines: OcrLine[]): AiSponsorResult {
  const rows = groupOcrRows(lines);
  let amount: number | null = null;
  let date: string | null = null;
  let name: string | null = null;
  let message: string | null = null;

  // 1. 金额：先键值对，再找最醒目的独立金额框
  for (const amountKv of matchKeyValueAll(rows, /赞赏金额|收款金额|付款金额|转账金额|实付金额|金额/)) {
    amount = parseMoney(amountKv.value);
    if (amount != null) break;
  }
  if (amount == null) {
    const candidates: Array<{ value: number; priority: number; height: number }> = [];
    for (const row of rows) {
      if (/(?:单号|订单|流水|交易|时间|日期|编号)/.test(row.text)) continue;
      for (const item of row.items) {
        const t = item.text.replace(/[,，\s]/g, '');
        // 排除时间、日期和长数字单号
        if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(t)) continue;
        if (/20[1-3]\d/.test(t) && (t.includes('-') || t.includes('/') || t.includes('年'))) continue;
        if (/\d{8,}/.test(t)) continue;
        const explicit = t.match(/^[+＋-]?[¥￥?？Y](\d{1,7}(?:\.\d{1,2})?)$/i)
          || t.match(/^[+＋][¥￥?？Y]?(\d{1,7}(?:\.\d{1,2})?)$/i)
          || t.match(/^(\d{1,7}(?:\.\d{1,2})?)元$/);
        if (explicit) {
          const val = Number(explicit[1]);
          if (val > 0 && val <= 1_000_000) {
            candidates.push({ value: Number(val.toFixed(2)), priority: 2, height: item.height });
          }
          continue;
        }
        const plain = t.match(/^(\d{1,6}\.\d{2})$/);
        if (plain) {
          const val = Number(plain[1]);
          if (val > 0 && val <= 1_000_000) {
            candidates.push({ value: Number(val.toFixed(2)), priority: 1, height: item.height });
          }
        }
      }
    }
    candidates.sort((a, b) => b.priority - a.priority || b.height - a.height);
    if (candidates.length > 0) amount = candidates[0].value;
  }

  // 2. 日期：先时间/日期行，再全局完整日期，最后短日期
  for (const dateKv of matchKeyValueAll(rows, /赞赏时间|收款时间|付款时间|转账时间|支付时间|到账时间|创建时间|交易时间|时间|日期/)) {
    date = normalizeDate(dateKv.value);
    if (date) break;
  }
  if (!date) {
    for (const row of rows) {
      if (/(20[1-3]\d)\s*(?:年|[./-])\s*\d{1,2}\s*(?:月|[./-])\s*\d{1,2}/.test(row.text)) {
        date = normalizeDate(row.text);
        if (date) break;
      }
    }
  }
  if (!date) {
    for (const row of rows) {
      const hit = normalizeDate(row.text);
      if (hit) {
        date = hit;
        break;
      }
    }
  }

  // 3. 昵称：先键值对，再“赞赏码-来自xxx / 来自xxx / xxx赞赏了你”
  for (const nameKv of matchKeyValueAll(rows, /赞赏方|赞赏人|付款方|付款人|转账人|支付人|对方账户|对方|昵称|来自/)) {
    name = cleanSponsorName(nameKv.value);
    if (name) break;
  }
  if (!name) {
    for (const row of rows) {
      const m = row.text.match(/赞赏码\s*[-—–]\s*来自\s*(.+)/)
        || row.text.match(/^来自\s*[:：]?\s*(.+)/)
        || row.text.match(/^(.{1,20}?)\s*(?:赞赏了你|向你付款)/);
      if (m) {
        const candidate = cleanSponsorName(m[1]);
        if (candidate) {
          name = candidate;
          break;
        }
      }
    }
  }
  if (!name && rows.some((row) => /^赞赏码$/.test(row.text.trim()))) {
    name = '匿名';
  }

  // 4. 留言：排除“收款方备注”（收款方自己的标签），按优先级遍历全部候选并拼接紧邻续行
  const msgCandidates = [
    ...matchKeyValueAll(rows, /赞赏留言|付款方留言|付款方备注|赞赏备注|转账说明|转账备注/, true),
    ...matchKeyValueAll(rows, /留言|附言|备注|说明/, false),
  ];
  for (const cand of msgCandidates) {
    const parts = [cand.value];
    const baseRow = rows[cand.rowIdx];
    for (let i = cand.rowIdx + 1; i < rows.length; i++) {
      const next = rows[i];
      if (next.y1 - baseRow.y2 > baseRow.height * 2.5 && i === cand.rowIdx + 1) break;
      if (i > cand.rowIdx + 1 && next.y1 - rows[i - 1].y2 > rows[i - 1].height * 1.6) break;
      // 遇到新的字段键行、状态噪点或交易号停止续行
      if (/^(?:赞赏|收款|付款|转账|支付|交易|商户|订单|当前|到账|创建|时间|日期|金额|单号|编号|备注|留言|说明|汇总|收益|对方|来源|账单|常见问题|联系|本服务)/.test(next.text)) {
        break;
      }
      if (
        SPONSOR_STATUS_NOISE.test(next.text) ||
        /^\d{10,}$/.test(next.text) ||
        /^[\u4e00-\u9fa5]{2,6}[:：]/.test(next.text)
      ) {
        break;
      }
      if (cand.mergedInline) {
        if (next.items[0] && next.items[0].x1 >= cand.valueX1 - next.height * 2) {
          parts.push(next.text);
        } else {
          break;
        }
      } else if (next.items[0] && cand.valueX1 > 0 && Math.abs(next.items[0].x1 - cand.valueX1) <= next.height * 4) {
        parts.push(next.text);
      } else if (next.items.length === 1) {
        parts.push(next.text);
      } else {
        break;
      }
    }
    const cleaned = cleanSponsorMessage(parts.join(''));
    if (cleaned) {
      message = cleaned;
      break;
    }
  }

  const hits = [amount != null, date != null, name != null, message != null].filter(Boolean).length;
  const confidence = Number(Math.min(0.95, 0.2 + hits * 0.2).toFixed(2));
  const avgScore = lines.length > 0
    ? lines.reduce((s, l) => s + (Number.isFinite(l.score) ? l.score : 0), 0) / lines.length
    : 0;
  const missing: string[] = [];
  if (amount == null) missing.push('金额');
  if (!date) missing.push('日期');
  if (!name) missing.push('昵称');

  return {
    name,
    amount,
    date,
    message,
    confidence: Number((confidence * (avgScore > 0 ? Math.min(1, avgScore + 0.08) : 1)).toFixed(2)),
    notes: missing.length > 0 ? `端侧识别完成，请补充：${missing.join('、')}` : '端侧识别完成，请核对后保存',
  };
}

const ORG_SUFFIX_RE = /(?:基金会|基[\u4e00-\u9fa5]?会|基|慈善总会|红十字会|公益协会|慈善会)$/;
const DONATION_NOISE_RE = /^(?:捐赠证书|荣誉证书|电子证书|证书专用章|捐赠证书专用章|支持我们|防伪验证|扫码验证|CHINA YOUTH|中国.*专用章)/i;

function orgStem(name: string): string {
  return name.replace(/\s+/g, '').replace(/(?:基金会|基[\u4e00-\u9fa5]?会|基|慈善总会|红十字会|公益协会|慈善会)$/, '');
}

function cleanOrgName(raw: string): string | null {
  const cleaned = raw
    .replace(/\d{8,}/g, '')
    .replace(/(?:捐赠)?证书专用章|专用章|电子章|公章/g, '')
    .replace(/[^\u4e00-\u9fa5]/g, '')
    .trim();
  const full = cleaned.match(/([\u4e00-\u9fa5]{2,24}(?:基金会|慈善总会|红十字会|公益协会|慈善会))/);
  if (full) return full[1];
  const sealed = cleaned.match(/(中国[\u4e00-\u9fa5]{2,14}|[\u4e00-\u9fa5]{3,16})(?:基[\u4e00-\u9fa5]?会|基)[\u4e00-\u9fa5]?$/);
  if (sealed) return `${sealed[1]}基金会`;
  return null;
}

export function parseDonationOcr(
  lines: OcrLine[],
  knownFoundations: string[] = [],
): AiDonationResult {
  const rows = groupOcrRows(lines);
  const fullLines = rows.map((r) => r.text);
  const compactAll = fullLines.join('\n');

  // 1. 证书编号
  let certNo: string | null = null;
  for (const text of fullLines) {
    const m = text.match(/(?:证书编号|编号)\s*[:：]?\s*([A-Za-z0-9][A-Za-z0-9\s-]{5,34})/)
      || text.match(/\bN[O0]\.?\s*([A-Za-z0-9][A-Za-z0-9\s-]{5,34})/i);
    if (m) {
      const code = m[1].replace(/\s+/g, '').replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
      if (code.length >= 6) {
        certNo = code;
        break;
      }
    }
  }

  // 2. 日期（优先底部落款行；若证书号以 YYYYMMDD 开头且更可靠，优先防印章误识）
  let date: string | null = dateFromCertNo(certNo);
  if (!date) {
    for (let i = rows.length - 1; i >= 0; i--) {
      const d = normalizeDate(rows[i].text);
      if (d) {
        date = d;
        break;
      }
    }
  }

  // 3. 基金会（先精确/主干匹配已知列表，应对红章遮挡“金/会”，再提取并补全）
  let foundation: string | null = null;
  const compactNoSpace = compactAll.replace(/\s+/g, '');
  if (knownFoundations.length > 0) {
    const sortedKnown = [...knownFoundations].sort((a, b) => b.length - a.length);
    for (const f of sortedKnown) {
      const cleanKnown = f.replace(/\s+/g, '');
      if (cleanKnown && compactNoSpace.includes(cleanKnown)) {
        foundation = f;
        break;
      }
    }
    if (!foundation) {
      for (const f of sortedKnown) {
        const stem = orgStem(f);
        if (stem.length >= 4 && compactNoSpace.includes(stem)) {
          foundation = f;
          break;
        }
      }
    }
  }
  if (!foundation) {
    for (let i = rows.length - 1; i >= 0; i--) {
      const t = rows[i].text;
      if (t.includes('专用章') && t.length < 10) continue;
      const org = cleanOrgName(t);
      if (org) {
        foundation = org;
        break;
      }
    }
  }

  // 4. 正文段落合并（跳过顶部标题/编号和底部落款，避免断行截断“「项目」”与“2/6天”）
  const certNoIdx = rows.findIndex((r) => /证书编号|\bN[O0]\.?\s*[A-Za-z0-9]{5,}/i.test(r.text));
  const bodyRows: OcrRow[] = [];
  for (let i = 0; i < rows.length; i++) {
    const t = rows[i].text;
    if (certNoIdx >= 0 && i <= certNoIdx) continue;
    if (DONATION_NOISE_RE.test(t) || /^\d{10,}$/.test(t.replace(/\s+/g, ''))) continue;
    if (i >= rows.length - 3 && (normalizeDate(t) || ORG_SUFFIX_RE.test(t.replace(/\s+/g, '')))) {
      continue;
    }
    if (/^[A-Za-z\s]{8,}$/.test(t)) continue;
    bodyRows.push(rows[i]);
  }
  const bodyText = bodyRows.map((r) => r.text.replace(/\s+/g, '')).join('');
  const bodyRaw = bodyRows.map((r) => r.text).join('\n');

  // 5. 捐赠人姓名
  let name: string | null = null;
  const dearMatch = bodyRaw.match(/亲爱的\s*([^\s，,。:：!！]{1,16})/);
  if (dearMatch) {
    name = dearMatch[1].trim();
  }
  if (!name) {
    for (const r of bodyRows) {
      const t = r.text.replace(/\s+/g, '').replace(/[:：]$/, '');
      if (
        t.length >= 2 &&
        t.length <= 10 &&
        !/感谢|捐赠|项目|成功|公益|支持|资助|承诺|我们|亲爱的|温暖|希望|元|基金会/.test(t) &&
        !/^\d+$/.test(t) &&
        !ORG_SUFFIX_RE.test(t)
      ) {
        name = t;
        break;
      }
      if (/感谢|亲爱的|您成功/.test(t)) break;
    }
  }

  // 6. 项目名称
  let project: string | null = null;
  const quoteMatch = bodyText.match(/[「『“《【]([^」』”》】]{2,36})[」』”》】]/);
  if (quoteMatch) {
    project = quoteMatch[1].trim();
  } else {
    const fallbackProj = bodyText.match(/(?:为|对)([^，,。]{2,28}?)项目(?:成功)?(?:捐赠|的支持)/);
    if (fallbackProj) project = fallbackProj[1].trim();
  }

  // 7. 金额（实物证书未印金额返回 null）
  let amount: number | null = null;
  const amtMatch = bodyText.match(/(?:成功)?捐赠了?([\d,，]+(?:\.\d{1,2})?)元/)
    || bodyText.match(/金额[:：]?[¥￥]?([\d,，]+(?:\.\d{1,2})?)元?/)
    || compactNoSpace.match(/捐赠了?([\d,，]+(?:\.\d{1,2})?)元/);
  if (amtMatch) {
    const val = Number(amtMatch[1].replace(/[,，]/g, ''));
    if (Number.isFinite(val) && val > 0 && val <= 10_000_000) {
      amount = Number(val.toFixed(2));
    }
  }

  // 8. 助力效应（换算型或实物资助型）
  let effect: string | null = null;
  const effMatch = bodyText.match(/这将会(为.+?)[。！!]/)
    || bodyText.match(/并资助(.+?)(?:[，,。]|我们承诺)/);
  if (effMatch) {
    effect = effMatch[1].trim().slice(0, 60);
  }

  const missing: string[] = [];
  if (!project) missing.push('项目');
  if (!foundation) missing.push('基金会');
  if (!date) missing.push('日期');
  if (!certNo) missing.push('证书号');

  const hitCount = [project, foundation, date, certNo, name].filter(Boolean).length;
  return {
    name,
    project,
    foundation,
    amount,
    amount_text: amount != null ? `${amount}元` : null,
    amount_unit: amount != null ? '元' : null,
    date,
    effect,
    cert_no: certNo,
    channel: null,
    confidence: Number(Math.min(0.95, 0.15 + hitCount * 0.16).toFixed(2)),
    notes: missing.length > 0 ? `端侧识别完成，请补充：${missing.join('、')}` : '端侧识别完成，请核对后保存',
  };
}
