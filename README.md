# 李柯的公益记录（lk.sydf.cc）

个人公益捐赠时间线、证书档案、赞赏名单与开源项目展示站，基于 **React + Vite + TypeScript + Tailwind CSS v4 + Orange UI Web** 构建，托管在 Cloudflare Pages；数据继续存放在仓库根目录 `data/*.json` 与 `images/`，由 Cloudflare Pages Functions（`functions/api/*`）通过 GitHub Contents API 维护。

## 常用命令

```bash
npm install        # 安装依赖（.npmrc 已包含 allow-remote=root）
npm run dev        # 本地开发（自动挂载根目录 data/ 和 images/）
npm run test       # 运行单元测试（Vitest）
npm run typecheck  # TypeScript 严格检查
npm run verify:data # 校验 donations.json / sponsors.json 与证书图片一致性
npm run build      # 构建至 dist/（自动拷贝 data/ 和 images/）
npm run optimize:images # 将新增大图批量压为 WebP 并同步更新 donations.json
```

## 目录结构

- `src/public/`：公开展示页（总览、公益记录、赞赏名单、开源与项目、统一扫码弹窗）
- `src/admin/`：管理后台（登录、单条与批量公益/赞赏录入、AI 识图填表、剪贴板粘贴）
- `src/data/projects.ts`：个人免费公开项目清单
- `src/lib/`：统计/筛选/格式化与浏览器端图片 WebP 压缩
- `public/assets/`：头像与无损二维码 PNG
- `data/`：公益与赞赏 JSON 数据（后台 API 直接读写）
- `images/`：公益证书 WebP 图片（后台 API 直接读写）
- `functions/`：Cloudflare Pages Functions 后端接口
- `scripts/`：图片瘦身与数据校验脚本

更多部署与环境变量说明见 [DEPLOY.md](DEPLOY.md)。
