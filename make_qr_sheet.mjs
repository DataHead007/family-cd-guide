import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';

const BASE_URL = 'https://datahead007.github.io/family-cd-guide';

const CARDS = [
  {
    badge: '总目录',
    badgeClass: 'badge-master',
    title: '家里 CD 听歌导览',
    sub: '全部 8 张唱片一览 · 随时切换',
    url: `${BASE_URL}/`,
    hint: '贴在 CD 收纳包封面'
  },
  {
    badge: 'CD 01',
    title: '马友友《Hush》',
    sub: '大提琴与人声即兴 · 13 首',
    url: `${BASE_URL}/cd1.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 02',
    title: '巴赫大提琴组曲（上）',
    sub: '马友友 · 第 1–3 号 · 18 首',
    url: `${BASE_URL}/cd2.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 03',
    title: '巴赫大提琴组曲（下）',
    sub: '马友友 · 第 4–6 号 · 18 首',
    url: `${BASE_URL}/cd3.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 04',
    title: '最令人放松的古典（上）',
    sub: '世界名曲舒缓精选 · 18 首',
    url: `${BASE_URL}/cd4.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 05',
    title: '最令人放松的古典（下）',
    sub: '世界名曲舒缓精选 · 18 首',
    url: `${BASE_URL}/cd5.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 06',
    title: '宝宝与父母舒缓古典',
    sub: '专属定制精选 · 14 首',
    url: `${BASE_URL}/cd6.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 07',
    title: '披头士《1》冠军全集',
    sub: '27 首英美冠军金曲',
    url: `${BASE_URL}/cd7.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 08',
    title: '70 年代欧美怀旧金曲',
    sub: 'Time-Life 时代生活 · 22 首',
    url: `${BASE_URL}/cd8.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 09',
    title: '皇后乐队《白金精选 I》',
    sub: 'Greatest Hits 日版 · 18 首',
    url: `${BASE_URL}/cd9.html`,
    hint: '微信扫码看曲目与歌词'
  },
  {
    badge: 'CD 10',
    title: '皇后乐队《白金精选 II》',
    sub: 'Greatest Hits II 日版 · 18 首',
    url: `${BASE_URL}/cd10.html`,
    hint: '微信扫码看曲目与歌词'
  },
  {
    badge: 'CD 11',
    title: '皇后乐队《白金精选 III》',
    sub: 'Greatest Hits III 含弗雷迪独唱 · 17 首',
    url: `${BASE_URL}/cd11.html`,
    hint: '微信扫码看曲目与歌词'
  },
  {
    badge: 'CD 12',
    title: '周杰伦《无与伦比》上',
    sub: '2004 台北巅峰演唱会 · 13 首',
    url: `${BASE_URL}/cd12.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 13',
    title: '周杰伦《无与伦比》下',
    sub: '2004 台北巅峰演唱会 · 12 首',
    url: `${BASE_URL}/cd13.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 14',
    title: '周杰伦录音室精选 I',
    sub: '2000–2002 黄金启航 · 14 首',
    url: `${BASE_URL}/cd14.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 15',
    title: '周杰伦录音室精选 II',
    sub: '2002–2005 巅峰神曲 · 14 首',
    url: `${BASE_URL}/cd15.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 16',
    title: '周杰伦录音室精选 III',
    sub: '2005–2007 中国风暖心 · 16 首',
    url: `${BASE_URL}/cd16.html`,
    hint: '微信扫码看曲目讲解'
  },
  {
    badge: 'CD 17',
    title: '周杰伦录音室精选 IV',
    sub: '魔杰座 / 跨时代 / 叶惠美 · 14 首',
    url: `${BASE_URL}/cd17.html`,
    hint: '微信扫码看曲目讲解'
  }
];

async function main() {
  const cardHtmlList = [];
  for (const card of CARDS) {
    const svg = await QRCode.toString(card.url, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      color: {
        dark: '#1f1a17',
        light: '#ffffff'
      }
    });

    const href = card.url === `${BASE_URL}/` ? './index.html' : `./${path.basename(card.url)}`;
    cardHtmlList.push(`
      <a class="card ${card.badgeClass === 'badge-master' ? 'card-master' : ''}" href="${href}">
        <div class="badge ${card.badgeClass || ''}">${card.badge}</div>
        <div class="qr-box">${svg}</div>
        <h2 class="title">${card.title}</h2>
        <p class="sub">${card.sub}</p>
        <p class="hint">${card.hint}</p>
      </a>
    `);
  }

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>家里 CD 二维码贴纸（A4 单页打印版）</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      background: #f5f2eb;
      color: #241e1a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      max-width: 210mm;
      margin: 18px auto 12px;
      padding: 14px 18px;
      background: #ffffff;
      border-radius: 12px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .toolbar-text h1 {
      font-size: 18px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .toolbar-text p {
      font-size: 13px;
      color: #6b6158;
      line-height: 1.5;
    }
    .print-btn {
      background: #8c3b2b;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .print-btn:hover {
      background: #732f21;
    }
    .sheet {
      width: 210mm;
      margin: 0 auto 24px;
      padding: 10mm;
      background: #ffffff;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      grid-auto-rows: 86mm;
      gap: 6mm;
    }
    .card {
      text-decoration: none;
      color: inherit;
      border: 1.2px dashed #c8bfb4;
      border-radius: 4mm;
      padding: 4.5mm 4mm 4mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      background: #ffffff;
      break-inside: avoid;
      transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
    }
    .card:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
      border-color: #8c3b2b;
    }
    .card-master {
      border: 1.5px dashed #8c3b2b;
      background: #fdf9f5;
    }
    .badge {
      display: inline-block;
      padding: 1.2mm 4mm;
      border-radius: 999px;
      background: #2f2824;
      color: #ffffff;
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .badge-master {
      background: #8c3b2b;
    }
    .qr-box {
      width: 40mm;
      height: 40mm;
      margin: 2.5mm 0 2mm;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .title {
      font-size: 11.5pt;
      font-weight: 700;
      color: #1f1a17;
      line-height: 1.3;
      margin-bottom: 1mm;
    }
    .sub {
      font-size: 8.5pt;
      color: #5d534a;
      line-height: 1.3;
      margin-bottom: 1.5mm;
    }
    .hint {
      font-size: 8pt;
      color: #8c3b2b;
      font-weight: 600;
      background: #f8efe9;
      padding: 0.8mm 2.8mm;
      border-radius: 999px;
    }
    @media screen and (max-width: 780px) {
      .toolbar {
        margin: 12px;
        flex-direction: column;
        align-items: flex-start;
      }
      .sheet {
        width: auto;
        margin: 0 12px 24px;
        padding: 12px;
        grid-template-columns: repeat(2, 1fr);
        grid-auto-rows: auto;
        gap: 10px;
      }
      .card {
        padding: 12px 8px;
      }
      .qr-box {
        width: 118px;
        height: 118px;
        margin: 8px 0;
      }
    }
    @media print {
      body {
        background: #ffffff;
      }
      .no-print {
        display: none !important;
      }
      .sheet {
        width: 100%;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-text">
      <h1>家里 CD 导览二维码贴纸（A4 3 列裁剪版）</h1>
      <p>建议用 A4 纸或不干胶贴纸直接打印，沿虚线剪下后贴在对应 CD 盒或收纳袋上。老人用微信「扫一扫」即可直接查看大字版曲目和讲解。</p>
    </div>
    <button class="print-btn" onclick="window.print()">打印 / 存为 PDF</button>
  </div>

  <main class="sheet">
    ${cardHtmlList.join('\n')}
  </main>
</body>
</html>
`;

  const rootDir = '/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide';
  fs.writeFileSync(path.join(rootDir, 'printable_qr_stickers.html'), html, 'utf8');
  fs.writeFileSync(path.join(rootDir, 'docs', 'qr.html'), html, 'utf8');
  console.log('Generated printable_qr_stickers.html and docs/qr.html with', CARDS.length, 'SVG QR codes.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
