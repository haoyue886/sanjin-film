# 变更记录

## 0.3.0 — 2026-11-28

一期多发多个平台，画幅不再预设：

- `SKILL.md` 输入不再要求确认画幅和发布平台；新增铁律 16：整屏页面不锁画布。
- `references/05-工程落地.md` 新增「画布自适应」：`--u = 短边 / 100`，同短边则字号间距一致，横竖屏只差可用宽度；中央正方形安全区；改画布后要重对哪些东西。
- `templates/page.html` 重写：去掉 viewport 像素尺寸和 `window.film.width/height`，所有尺寸改 `calc(n * var(--u))`，加 resize 重排。
- `templates/制作单.md`、`references/02-制作单.md`：「画幅 / 平台」两行合并为「画布：不预设」。
- `references/01-流程.md`：S2 的一帧要在横竖屏各看一次；生图清单去掉画幅栏。
- `references/06-素材与生成.md`、`references/08-角色资产.md`、`templates/角色卡.md`：生图改成方形 + 12% 透明边距，不做满幅背景。
- 测试新增两条：不预设画幅与平台、页面模板不锁画布。

## 0.2.1 — 2026-11-28

- 更正：gpt-image 2.6 可以直接出 GIF / APNG / PNG 序列，0.2.0 里「只出静帧」的说法是错的。
- `references/08-角色资产.md` 的动图部分改成三条路：直出动图 / i2v / 姿态帧，并给出按动作类型选择的判据。L2 六件套默认先走直出。
- 补直出 GIF 的两个额外检查点：首尾同帧、调色板与透明通道。

## 0.2.0 — 2026-11-28

做完第一期后按三个实际问题改：

**角色 IP 从缺省变成流程的一环**
- 新增 `references/08-角色资产.md`：角色卡六项锚点、四层资产、L2 六件套循环动图、生图三段式提示词、i2v 提示词（只动局部 / 镜头锁死 / 首尾同帧）、一致性五看、导出规格、回库。
- 新增 `templates/角色卡.md`。
- 明确 gpt-image 出静帧，动图走 i2v 或序列帧两条路。

**素材从一次性变成可复用**
- 新增素材库约定与 `tools/asset.mjs`（init / add / search / use / list / check），零依赖。
- S4 增加「先搜库」闸门，清单必须逐条标「复用 id」或「新做理由」。
- 新增 `templates/素材清单.md`。
- `SKILL.md` 铁律 13：先复用后生成，新生成必须回库。

**动效从默认缓动变成有名有参数**
- 新增 `references/09-动效命名.md`：接入 motion-prompt 的三层用法、精选 50 条、动效「太一般」的五条诊断、i2v 与页面动效的分工。
- `SKILL.md` 铁律 15：每个动作必须有名字。

**可维护、可分发**
- 新增 `references/10-进化.md`、`规则台账.md`、`CHANGELOG.md`。
- 新增 `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` 三个入口和 `install.sh`。
- 新增 `tools/check.mjs`、`tests/`、GitHub Actions。
- `SKILL.md` 加 `version`。

## 0.1.0 — 2026-11-26

初版。配音驱动的六阶段流程、12 条铁律、OpenFilm 素材映射、审片返修。
