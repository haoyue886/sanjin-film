# sanjin-film

用**配音驱动**的方式剪讲解视频的 agent skill。产出不是一段 MP4，而是一个能在 **OpenFilm Studio** 里直接打开、拖、裁、改的工程：`film.html` 时间线 + 一镜一页的 `scenes/*.html` + `assets/` 素材。

给 Claude Code、Codex、Gemini CLI 用同一个目录，规则只有一份。

## 它和普通「剪视频」有什么不同

- **时间只从配音来。** 每页的起止时间取逐字稿的 cue，精确到毫秒。没有稿就先转写，不估。
- **一镜一页。** 每个镜头是一页 HTML，导出 `window.film.frame(t)`，随时单独改，不牵动全片。
- **画面是 t 的函数。** 同一个 t 永远画同一张图，不用随机数、不用累加状态。抽帧才可信。
- **先复用，后生成。** 角色、图片、动效都是跨期资产，第一期建好，后面每期先搜库。
- **规则会长大。** 返工 → 规则台账 → 下次生效。三个 agent 共用一份，改一处三处同步。

## 安装

```bash
git clone https://github.com/haoyue886/sanjin-film.git ~/sanjin-film
cd ~/sanjin-film
./install.sh
```

`install.sh` 会软链接到 `~/.claude/skills`、`~/.codex/skills`、`~/.gemini/skills`（存在哪个装哪个）。也可以用 `--target` 指定，或 `--copy` 复制安装。

用 skills CLI 的环境：

```bash
npx skills add haoyue886/sanjin-film
```

## 一期怎么走

| 阶段 | 干什么 | 过关条件 |
| --- | --- | --- |
| S1 拆段 | 按叙事任务划段，标画面类型 | 用户认了划段 |
| S2 定外观 | 用真实内容渲染一屏，交一帧 | 用户认了外观 |
| S3 剧本 | 配音原文 / 看到什么 / 镜头怎么走 / 要你判断 | 用户审过剧本 |
| S4 预制 | 搜库、补素材、角色动图、录屏点位、字幕 | 素材进 `assets/`，新做的已回库 |
| S5 制作 | `film.html` + 逐页 `scenes/` | 首版从头放到尾 |
| S6 审片 | 抽帧 + 1× 观看 + 逐帧扫 | 用户看过并给意见 |

阶段能合并，不能跳。没剧本就画图、没定外观就铺全片，都会整段返工。

## 三件跨期资产

| 资产 | 文件 | 为什么单列 |
| --- | --- | --- |
| 角色 IP | `references/08-角色资产.md` | 角色是 IP，不是一期的临时素材。有卡才不会每期换一个人 |
| 素材库 | `references/06-素材与生成.md` + `tools/asset.mjs` | 生成过的东西要能下一期直接搜到 |
| 动效名 | `references/09-动效命名.md` | 「淡入」做出的一般，「五次方 ease-out + 过冲」就不一般 |

### 素材库

库是母版，工程里是副本。库的位置按 `$SANJIN_LIBRARY` → `./素材库` → `~/Movies/素材库` 依次找。

```bash
node tools/asset.mjs search --role 叁金 --tag 循环
node tools/asset.mjs add idle.webm --role 叁金 --action 待机 \
  --tags 循环,透明 --loop --alpha --duration 3 --prompt "只让天线摆动……" --tool kling
node tools/asset.mjs use 叁金-待机 --to assets/角色
node tools/asset.mjs check
```

每条资产都记：角色、动作、标签、尺寸、时长、是否循环、是否透明、sha256、提示词、模型、日期、用在哪几期。`check` 会查出文件丢失和内容被换。

## 目录

```
SKILL.md              入口，铁律和阶段
references/           按需读的细则（01–10）
templates/            制作单、镜头剧本、检查清单、角色卡、素材清单、页面骨架
tools/asset.mjs       素材库 CLI
tools/check.mjs       结构检查
tests/                结构与 CLI 的测试
规则台账.md            规则变更记录
install.sh            装进三个 agent
```

## 接入 motion-prompt

[showheyohtaki/motion-prompt](https://showheyohtaki.github.io/motion-prompt/) 是一份 264 条的动效词典，每条都带时间区间和缓动参数（MIT）。

```bash
npx skills add showheyohtaki/motion-prompt
```

它解决「动作叫什么、参数怎么给」，不解决「这一屏该发生什么」。后者在 `references/04-画面规则.md`。

## 让它长大

改完跑：

```bash
npm test
```

新规则先进 `规则台账.md` 的「试行」，三期无问题升「稳定」。细则见 `references/10-进化.md`。

## 依赖

- [OpenFilm Studio](https://openfilm.app)（审片、出片）
- Node 18+（素材库工具和检查脚本）
- 可选：`ffmpeg`、motion-prompt

## 致谢

动效词汇与规格来自 [showheyohtaki/motion-prompt](https://github.com/showheyohtaki/motion-prompt)（MIT）。

## 许可

MIT，见 `LICENSE`。
