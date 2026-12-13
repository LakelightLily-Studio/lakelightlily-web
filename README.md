# lakelightlily-web

湖光铃兰工作室（Lakelight Lily）官网的静态源码。

- 线上：<https://lakelightlily.pages.dev>
- 托管：Cloudflare Pages，项目名 `lakelightlily`，生产分支 `main`
- 纯静态站点，没有构建步骤，仓库根目录就是部署目录

## 页面与资源

- `index.html`：工作室首页（首屏动画、项目、关于我们、核心成员、特别鸣谢）
- `pcl-swift.html` / `betterfi.html`：两个产品页
- `404.html`：自定义未找到页
- `style.css` 为全站样式，`product.css` / `betterfi.css` 为产品页样式
- `binary.js` 负责首屏动画与核心成员，`product.js` / `betterfi.js` 负责产品页交互，`readonly.js` 让展示文字只读
- `assets/` 放图片与 `marks.js`

## 本地预览

```bash
python3 -m http.server 8000
```

然后打开 <http://127.0.0.1:8000>。直接双击 HTML 用 `file://` 打开会让成员接口取不到数据，请用本地服务器。

## 部署

```bash
npx wrangler login
npx wrangler pages deploy . --project-name=lakelightlily --branch=main
```

推送到 `main` 不会自动部署：当前是 Direct Upload 项目。要自动部署，可加一个 GitHub Actions
工作流跑上面这条命令（需要 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID` 两个 secret）。

## 核心成员接口

`/api/members` 由 `functions/api/members.js` 提供（Cloudflare Pages Functions）：

- 服务端读取组织 `.github/profile/README.md` 的「## 核心成员」小节，解析出 `login` 与角色
- 返回 `{ members: [{ login, role }], source, fetchedAt }`，边缘缓存 1 小时
- 上游不可达时返回 502，不缓存错误

前端按顺序降级：同源接口 → 直连 `raw.githubusercontent.com` → `localStorage` 缓存 → 内嵌快照。
这样浏览器不再直接依赖 GitHub 域名，国内访问也不会因为 raw 域名不稳而开天窗。

成员头像仍取自 `github.com/<login>.png`，加载失败时退回首字母。

## 来源

官网原先放在 `LakelightLily-Studio/PCL.Swift` 的 `docs/`，2026-12-13 迁到本仓库，
迁移提交见 PCL.Swift 的 `docs(site): 官网源码迁出到独立仓库 lakelightlily-web`。
之后官网只在本仓库维护。

## 许可

内容许可尚未确定，暂不附 `LICENSE`。PCL.Swift 与 BetterFI 各自的许可见对应仓库。
