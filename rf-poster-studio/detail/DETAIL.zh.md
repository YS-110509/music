# Rhythm Forge 海报工坊

把当前工作区里的 Rhythm Forge（RF）应用，变成一张 **1920×1080 / 16:9** 的发布海报。

海报的构图是“DeepSeek 官网式留白 + RF 深海鲸歌实机卡”：左侧是大字标题、版本胶囊、一句话更新副标题、特性胶囊和 6 键键帽；右侧是 3D 六轨音游卡，带判定线、PERFECT+、COMBO 和主题竖排字。所有内容都从应用文件里现读，不是写死的文案。

## 它读取什么

| 来源 | 用途 |
| --- | --- |
| `index.html` 的 `RF_VERSION` | 版本号、页脚 |
| `<html data-theme="…">` + `:root[data-theme="…"]` | 当前主题 id、强调色、面板色、文字色 |
| `data-theme-btn` 文案 | 主题中文名，如“深海鲸歌” |
| `README.md` 当前版本 changelog | 一句话副标题、特性胶囊、版本日期 |
| `README.md` 玩法键位 | 键帽 `S D F J K L` |
| `index.html` 的 `Develop by …` | 页脚团队署名 |

如果 README 缺失，仍会用 `index.html` 的标题和默认主题色生成；如果 changelog 里没有对应版本，会自动回退到 README 开头。

## 怎么用

在对话里直接说：

> 用 `rf_poster` 给当前 RF 应用生成一张 v0.4.0 宣传海报。

也可以明确传参：

- `appDir`：RF 应用目录，默认当前会话工作目录；相对路径按工作目录解析。
- `outDir`：输出目录，默认 `<appDir>/posters`；相对路径按 `appDir` 解析。
- `title`：覆盖标题，默认取游戏名。
- `subtitle`：覆盖一句话副标题，默认取当前版本更新亮点。

生成后打开 `posters/rhythm-forge-v0.4.0-poster.html`，点 **下载 PNG** 即可导出 1920×1080 位图。SVG 本身就是 1920×1080，可直接用于印刷或社媒。

## 输出

```
posters/
  rhythm-forge-v0.4.0-poster.svg    # 确定性矢量海报，1920×1080
  rhythm-forge-v0.4.0-poster.html   # 预览 + 一键导出 PNG
```

## 设计约束

- 不联网、不引入图片或字体文件；中文走系统字体（微软雅黑 / 苹方），英文走 Segoe UI。
- 只读应用文件；除 `outDir` 外不写入任何位置。
- 同一份输入永远生成同一张 SVG，方便 diff 和回归。
- 深色卡片会跟随应用当前主题的强调色；换到“霓虹”主题时，薄荷色会自动变成霓虹主题的强调色。
