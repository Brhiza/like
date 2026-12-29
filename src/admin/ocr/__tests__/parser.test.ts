import { describe, expect, it } from 'vitest';
import type { OcrLine } from '../engine.js';
import { parseDonationOcr, parseSponsorOcr } from '../parser.js';

function makeLine(text: string, x1: number, y1: number, x2: number, y2: number, score = 0.96): OcrLine {
  return {
    text,
    score,
    x1,
    y1,
    x2,
    y2,
    cx: (x1 + x2) / 2,
    cy: (y1 + y2) / 2,
    height: Math.max(1, y2 - y1),
  };
}

describe('parseSponsorOcr', () => {
  it('parses WeChat reward code detail screenshot', () => {
    const lines = [
      makeLine('赞赏码-来自测试好友', 120, 120, 420, 152),
      makeLine('+¥66.60', 170, 190, 390, 260),
      makeLine('当前状态', 40, 320, 140, 346),
      makeLine('已存入零钱', 200, 320, 360, 346),
      makeLine('赞赏方', 40, 370, 140, 396),
      makeLine('测友阿明', 200, 370, 340, 396),
      makeLine('赞赏时间', 40, 420, 140, 446),
      makeLine('2026年12月28日 20:15', 200, 420, 460, 446),
      makeLine('赞赏留言', 40, 470, 140, 496),
      makeLine('端侧识图真快', 200, 470, 400, 496),
      makeLine('交易单号', 40, 520, 140, 546),
      makeLine('420000219820261228123456', 200, 520, 520, 546),
    ];
    const res = parseSponsorOcr(lines);
    expect(res.amount).toBe(66.6);
    expect(res.name).toBe('测友阿明');
    expect(res.date).toBe('2026-12-28');
    expect(res.message).toBe('端侧识图真快');
  });

  it('parses WeChat receipt notification with multiline message', () => {
    const lines = [
      makeLine('微信支付', 40, 60, 150, 88),
      makeLine('收款金额', 40, 140, 140, 166),
      makeLine('¥50.00', 160, 128, 360, 180),
      makeLine('付款方备注', 40, 230, 170, 256),
      makeLine('V2 更新很大', 200, 230, 440, 256),
      makeLine('支持一拨！', 200, 266, 360, 292),
      makeLine('收款时间', 40, 340, 140, 366),
      makeLine('2026-12-14 10:20:05', 200, 340, 440, 366),
      makeLine('付款方', 40, 390, 140, 416),
      makeLine('momo', 200, 390, 300, 416),
    ];
    const res = parseSponsorOcr(lines);
    expect(res.amount).toBe(50);
    expect(res.name).toBe('momo');
    expect(res.date).toBe('2026-12-14');
    expect(res.message).toBe('V2 更新很大支持一拨！');
  });

  it('returns null name for 微信用户 and filters empty message', () => {
    const lines = [
      makeLine('赞赏码', 180, 90, 300, 120),
      makeLine('+5.00', 160, 160, 360, 220),
      makeLine('赞赏方', 40, 290, 130, 316),
      makeLine('微信用户', 190, 290, 310, 316),
      makeLine('赞赏时间', 40, 340, 130, 366),
      makeLine('2026/12/22 09:11', 190, 340, 410, 366),
      makeLine('赞赏留言', 40, 390, 130, 416),
      makeLine('无', 190, 390, 230, 416),
    ];
    const res = parseSponsorOcr(lines);
    expect(res.name).toBeNull();
    expect(res.amount).toBe(5);
    expect(res.date).toBe('2026-12-22');
    expect(res.message).toBeNull();
    expect(res.notes).not.toContain('请补充');
  });

  it('handles inline key-value format and ignores order numbers', () => {
    const lines = [
      makeLine('赞赏金额：￥18.80', 40, 100, 340, 130),
      makeLine('来自：小王同学', 40, 160, 300, 190),
      makeLine('交易单号 100003950120261201', 40, 220, 460, 250),
      makeLine('时间：2026.12.01 18:00', 40, 280, 360, 310),
    ];
    const res = parseSponsorOcr(lines);
    expect(res.amount).toBe(18.8);
    expect(res.name).toBe('小王同学');
    expect(res.date).toBe('2026-12-01');
  });

  it('parses real WeChat reward bill screenshot with 收款方备注 above 付款方留言', () => {
    const lines = [
      makeLine('20:51 22', 43, 43, 180, 76),
      makeLine('全部账单', 733, 114, 860, 149),
      makeLine('赞赏码-来自章成军', 338, 311, 560, 338),
      makeLine('+20.00', 376, 384, 520, 423),
      makeLine('当前状态 已存入零钱', 61, 561, 320, 589),
      makeLine('收款方备注 赞赏码', 63, 605, 310, 629),
      makeLine('付款方留言 太流弊，下载了5个图标包，没能力支持更多', 62, 649, 760, 673),
      makeLine('收款时间 2026年12月28日20:51:19', 62, 693, 490, 717),
      makeLine('转账单号 1000108101202612281813547042459', 61, 735, 620, 760),
      makeLine('本服务由财付通提供', 366, 1900, 540, 1920),
    ];
    const res = parseSponsorOcr(lines);
    expect(res.name).toBe('章成军');
    expect(res.amount).toBe(20);
    expect(res.date).toBe('2026-12-28');
    expect(res.message).toBe('太流弊，下载了5个图标包，没能力支持更多');
  });

  it('never pollutes message with custom 收款方备注', () => {
    const withPayerMsg = parseSponsorOcr([
      makeLine('赞赏码-来自测试用户', 300, 300, 560, 328),
      makeLine('+10.00', 360, 380, 500, 418),
      makeLine('收款方备注 请我喝杯咖啡', 62, 605, 390, 629),
      makeLine('付款方留言 加油！', 62, 649, 320, 673),
      makeLine('收款时间 2026年12月28日12:00:00', 62, 693, 490, 717),
    ]);
    expect(withPayerMsg.message).toBe('加油！');

    const onlyPayeeRemark = parseSponsorOcr([
      makeLine('赞赏码-来自测试用户', 300, 300, 560, 328),
      makeLine('+10.00', 360, 380, 500, 418),
      makeLine('收款方备注 请我喝杯咖啡', 62, 605, 390, 629),
      makeLine('收款时间 2026年12月28日12:00:00', 62, 693, 490, 717),
    ]);
    expect(onlyPayeeRemark.message).toBeNull();
  });

  it('handles merged inline multiline continuation with colon and no-space key', () => {
    const multiline = parseSponsorOcr([
      makeLine('赞赏码-来自林同学', 300, 300, 560, 328),
      makeLine('+15.00', 360, 380, 500, 418),
      makeLine('付款方留言 第一行内容，包含冒号：继续', 62, 649, 680, 673),
      makeLine('第二行缩进续行', 200, 685, 420, 709),
      makeLine('收款时间 2026年12月28日15:00:00', 62, 730, 490, 754),
      makeLine('本服务由财付通提供', 366, 1900, 540, 1920),
    ]);
    expect(multiline.message).toBe('第一行内容，包含冒号：继续第二行缩进续行');

    const noSpace = parseSponsorOcr([
      makeLine('赞赏码-来自阿飞', 300, 300, 560, 328),
      makeLine('+8.80', 360, 380, 500, 418),
      makeLine('付款方留言支持作者', 62, 649, 340, 673),
      makeLine('收款时间 2026年12月28日16:00:00', 62, 693, 490, 717),
    ]);
    expect(noSpace.message).toBe('支持作者');
  });

  it('leaves name null without missing prompt on anonymous WeChat reward bill', () => {
    const res = parseSponsorOcr([
      makeLine('19:04 69', 43, 43, 180, 76),
      makeLine('全部账单', 733, 114, 860, 149),
      makeLine('赞赏码', 400, 311, 490, 338),
      makeLine('+10.00', 376, 384, 520, 423),
      makeLine('当前状态 已存入零钱', 61, 561, 320, 589),
      makeLine('收款方备注 赞赏码', 63, 605, 310, 629),
      makeLine('付款方留言 牛逼！', 62, 649, 320, 673),
      makeLine('收款时间 2026年12月27日07:53：06', 62, 693, 490, 717),
      makeLine('转账单号 1000108101202612271621055288445', 61, 735, 620, 760),
    ]);
    expect(res.name).toBeNull();
    expect(res.amount).toBe(10);
    expect(res.date).toBe('2026-12-27');
    expect(res.message).toBe('牛逼！');
    expect(res.notes).not.toContain('请补充');
  });
});

describe('parseDonationOcr', () => {
  it('parses Tencent Charity certificate (amount + effect)', () => {
    const lines = [
      makeLine('捐赠证书', 260, 120, 520, 170),
      makeLine('NO. 5L5V86RF9BJ0E03N', 200, 190, 580, 220),
      makeLine('李柯', 350, 270, 430, 304),
      makeLine('感谢你为「备灾救灾 赈济解困」成功捐', 100, 360, 680, 392),
      makeLine('赠了1000元，这将会为受灾家庭带来2', 100, 405, 680, 437),
      makeLine('6天生活物资。感谢你，让世界更温暖', 100, 450, 680, 482),
      makeLine('。', 100, 495, 130, 522),
      makeLine('中国红十字基金会', 450, 720, 680, 750),
      makeLine('2026年07月07日', 470, 765, 680, 795),
    ];
    const res = parseDonationOcr(lines);
    expect(res.cert_no).toBe('5L5V86RF9BJ0E03N');
    expect(res.name).toBe('李柯');
    expect(res.project).toBe('备灾救灾赈济解困');
    expect(res.amount).toBe(1000);
    expect(res.effect).toBe('为受灾家庭带来26天生活物资');
    expect(res.foundation).toBe('中国红十字基金会');
    expect(res.date).toBe('2026-07-07');
  });

  it('parses CYDF Hope Project certificate', () => {
    const lines = [
      makeLine('中国青少年发展基金会', 220, 80, 560, 112),
      makeLine('CHINA YOUTH DEVELOPMENT FOUNDATION', 180, 120, 600, 140),
      makeLine('捐赠证书', 280, 190, 500, 236),
      makeLine('证书编号: 2026052654696682', 210, 255, 570, 282),
      makeLine('亲爱的 李柯', 120, 340, 280, 370),
      makeLine('您成功为「希望工程1+1助学行动」项目捐赠了', 120, 400, 680, 430),
      makeLine('5,000 元。', 120, 445, 290, 475),
      makeLine('中国青少年发展基金会', 420, 730, 680, 760),
      makeLine('2026年05月26日', 470, 775, 680, 805),
    ];
    const res = parseDonationOcr(lines, ['中国青少年发展基金会']);
    expect(res.cert_no).toBe('2026052654696682');
    expect(res.name).toBe('李柯');
    expect(res.project).toBe('希望工程1+1助学行动');
    expect(res.amount).toBe(5000);
    expect(res.effect).toBeNull();
    expect(res.foundation).toBe('中国青少年发展基金会');
    expect(res.date).toBe('2026-05-26');
  });

  it('parses in-kind material certificate without amount', () => {
    const lines = [
      makeLine('捐赠证书', 260, 120, 520, 170),
      makeLine('NO. MNPF641KO0', 220, 190, 560, 220),
      makeLine('李柯', 350, 270, 430, 304),
      makeLine('感谢你对「困境儿童温暖包计划」项目', 100, 360, 680, 392),
      makeLine('的支持，并资助安徽省六安市1个温暖', 100, 405, 680, 437),
      makeLine('包温暖包物资，我们承诺，会带着深厚', 100, 450, 680, 482),
      makeLine('中国社会福利基金会', 430, 720, 680, 750),
      makeLine('2023年01月12日', 470, 765, 680, 795),
    ];
    const res = parseDonationOcr(lines);
    expect(res.cert_no).toBe('MNPF641KO0');
    expect(res.name).toBe('李柯');
    expect(res.project).toBe('困境儿童温暖包计划');
    expect(res.amount).toBeNull();
    expect(res.effect).toBe('安徽省六安市1个温暖包温暖包物资');
    expect(res.foundation).toBe('中国社会福利基金会');
    expect(res.date).toBe('2023-01-12');
  });

  it('handles real-world PP-OCRv4 red-stamp and ¥→? quirks', () => {
    const sponsor = parseSponsorOcr([
      makeLine('赞赏码-来自测试好友', 120, 120, 420, 152),
      makeLine('+?66.60', 170, 190, 390, 260),
      makeLine('赞赏方 测友阿明', 40, 370, 340, 396),
      makeLine('赞赏时间 2026年12月28日20:15', 40, 420, 460, 446),
      makeLine('赞赏留言 端侧识图真快', 40, 470, 400, 496),
    ]);
    expect(sponsor.amount).toBe(66.6);
    expect(sponsor.name).toBe('测友阿明');
    expect(sponsor.date).toBe('2026-12-28');
    expect(sponsor.message).toBe('端侧识图真快');

    const redStamp = parseDonationOcr([
      makeLine('捐赠证书', 260, 120, 520, 170),
      makeLine('NO.5L5V86RF9BJ0E03N', 200, 190, 580, 220),
      makeLine('李柯', 350, 270, 430, 304),
      makeLine('感谢你为「备灾救灾赈济解困」成功捐', 100, 360, 680, 392),
      makeLine('赠了1000元，这将会为受灾家庭带来2', 100, 405, 680, 437),
      makeLine('6天生活物资。感谢你。让世界更温暖', 100, 450, 680, 482),
      makeLine('" 中国红十字基会', 440, 720, 680, 750),
      makeLine('2026年07用07日', 470, 765, 680, 795),
    ]);
    expect(redStamp.foundation).toBe('中国红十字基金会');
    expect(redStamp.date).toBe('2026-07-07');

    const redStampHomoglyph = parseDonationOcr([
      makeLine('捐赠证书', 260, 120, 520, 170),
      makeLine('NO.5L5V86RF9BJ0E03N', 200, 190, 580, 220),
      makeLine('李柯', 350, 270, 430, 304),
      makeLine('中国红十字基鑫会', 440, 720, 680, 750),
      makeLine('2026年07月07日', 470, 765, 680, 795),
    ]);
    expect(redStampHomoglyph.foundation).toBe('中国红十字基金会');
    expect(redStampHomoglyph.date).toBe('2026-07-07');

    const hope = parseDonationOcr(
      [
        makeLine('证书编号：2026052654696682', 210, 255, 570, 282),
        makeLine('亲爱的李柯', 120, 340, 280, 370),
        makeLine('您成功为「希望工程1+1助学行动」项目捐赠了', 120, 400, 680, 430),
        makeLine('5,000元。', 120, 445, 290, 475),
        makeLine('中国青少年发居基', 420, 730, 680, 760),
        makeLine('2026年05用26日', 470, 775, 680, 805),
      ],
      ['中国青少年发展基金会'],
    );
    expect(hope.date).toBe('2026-05-26');
    expect(hope.cert_no).toBe('2026052654696682');
    expect(hope.amount).toBe(5000);
  });
});
