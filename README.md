# Wallhaven Helper

给 `wallhaven.cc` 用的 Tampermonkey 小脚本，现在会做三件事：

- 给每张缩略图常驻显示 star 数
- 右侧偏上位置挂一个可收起的悬浮抽屉，鼠标放上去才展开
- 支持按 `>= X star` 持续筛选，并可手动按当前已加载图片的 star 数降序排序

## Files

- `wallhaven-helper.user.js`: 可直接安装的 Tampermonkey 脚本
- `tests/fixtures/wallhaven-search.html`: 本地测试夹具
- `tests/userscript.spec.js`: 本地自动化测试
- `tests/live.spec.js`: live 站点烟雾测试

## Install

1. 安装浏览器扩展 `Tampermonkey`
2. 新建脚本并粘贴 `wallhaven-helper.user.js` 的内容
3. 打开 `https://wallhaven.cc/search?q=landscape` 或 `https://wallhaven.cc/toplist`
4. 看到缩略图左上角出现 star 徽标，右侧偏下出现 `★筛` 小标签，就算脚本挂上去了
5. 鼠标放到 `★筛` 上，面板会展开，可输入最小 star 阈值，也可点击 `Star 排序 ↓`

## Test

安装依赖：

```bash
npm install
npx playwright install chromium
```

运行本地 fixture 自动化测试：

```bash
npm test
```

运行 live 烟雾测试：

```bash
$env:LIVE_WALLHAVEN=1
npm run test:live
```

## Manual Smoke Check

- 搜索页里确认每张缩略图左上角都有常驻 star 徽标
- 右侧偏下默认只显示 `★筛` 小标签，鼠标移上去后完整面板展开
- 输入 `20` 之类的阈值后，只保留 `>= 20 star` 的图片，低于阈值的会隐藏
- 点击 `清除筛选` 后，隐藏图片恢复
- 点击 `Star 排序 ↓` 后，当前已加载图片按 star 数从大到小重排
- 向下滚动触发新图片加载后，新图片也会自动出现 star 徽标，并立即套用当前筛选
- 新加载图片不会自动插队重排；再次点击排序按钮后才会参与排序
