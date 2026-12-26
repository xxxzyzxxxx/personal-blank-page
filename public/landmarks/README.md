# 城市地标画作

每个城市一个文件夹，键名与 `src/cities.js` 的 `art` 字段一致：

| 文件夹 | 城市 | 地标 |
| --- | --- | --- |
| temple | 北京 | 天坛 |
| pearl | 上海 | 东方明珠 |
| tokyo | 东京 | 东京塔 |
| marina | 新加坡 | 滨海湾金沙 |
| opera | 悉尼 | 悉尼歌剧院 |
| basil | 莫斯科 | 圣瓦西里大教堂 |
| bigben | 伦敦 | 伊丽莎白塔 |
| eiffel | 巴黎 | 埃菲尔铁塔 |
| pyramids | 开罗 | 吉萨金字塔 |
| burj | 迪拜 | 哈利法塔 |
| gateway | 孟买 | 印度门 |
| liberty | 纽约 | 自由女神像 |
| griffith | 洛杉矶 | 格里菲斯天文台 |
| palace | 墨西哥城 | 艺术宫 |
| masp | 圣保罗 | 圣保罗艺术博物馆 |
| table | 开普敦 | 桌山 |
| lagos | 拉各斯 | 国家剧院 |
| diamond | 檀香山 | 钻石山 |
| papeete | 帕皮提 | 帕皮提主教座堂 |
| skytower | 奥克兰 | 天空塔 |
| russky | 符拉迪沃斯托克 | 俄罗斯岛大桥 |
| bayterek | 阿斯塔纳 | 巴伊杰列克塔 |
| redeemer | 里约热内卢 | 救世基督像 |
| obelisco | 布宜诺斯艾利斯 | 方尖碑 |
| watarun | 曼谷 | 郑王庙 |
| petronas | 吉隆坡 | 双子塔 |
| redfort | 德里 | 红堡 |
| nuuk | 努克 | 努克大教堂 |
| colosseum | 罗马 | 斗兽场 |
| hagia | 伊斯坦布尔 | 圣索菲亚大教堂 |
| hallgrims | 雷克雅未克 | 哈尔格林姆教堂 |

新城市的文件夹名就是 `art` 键名，加城市只需在 `src/cities.js` 加一行并放入 `01.png`，不用改其他代码。

## 放图片

- 支持 jpg / jpeg / png / webp，任意文件名，按文件名排序显示。
- 第一张（如 `01.png`）是城市卡片上默认显示的画作。
- 文件名会作为画作的悬停标题：`02-eiffel-dusk.jpg` → "eiffel dusk"。用 `-` 或 `_` 分词。
- 把油画放进对应文件夹、**刷新页面**即可，不需要改代码或重启服务——本地服务会实时列出文件夹内容（`/public/landmarks/<键>/index.json`）。
- 多张时卡片画作两侧出现 ‹ › 箭头和"1 / N"角标，可点击或在画上左右滑动切换；单张时不显示。
- 建议横向或方形构图、长边 1600 px 以上；卡片上以 304 × 162 裁切显示（居中偏上）。

## 当前内容

15 张 `01.png` 为半写实概念插画。其中 14 张由本项目最初用 imagegen 工具生成（1536 × 1024）；**莫斯科一张在 2026-12-09 用同一条统一提示词经 Pollinations（FLUX 模型，免费额度）重新生成**——原图在改换地标时被覆盖丢失。免费额度把输出压到 940 × 627 并加了水印，成品裁掉水印和黑边后为 870 × 580，在 304 × 162 的卡片上显示无差别；如需与其他图同分辨率，用同一提示词重新生成一张覆盖即可。

统一提示词（`[subject]` 取上表地标名）：

`Use case: stylized-concept. Asset type: small landmark artwork for a dark cyberpunk 3D globe city information card. A richly detailed semi-realistic digital painting of [subject]. Center the landmark, show its complete recognizable silhouette large enough to read at thumbnail size. Dusk atmospheric light, sophisticated deep navy shadows with restrained warm highlights, realistic materials, premium cinematic editorial concept art. Landscape or square composition suitable for cropping. No line art, no flat vector, no cartoon icon, no text, labels, border, logo or watermark.`

莫斯科的 `[subject]`：`Saint Basil's Cathedral, Red Square, Moscow, with its clustered striped onion domes`。

## 新增 16 座城市（2026-12-22）

先用 `node scripts/make-placeholders.mjs` 生成占位封面（深蓝渐变 + 点阵，不覆盖已有文件），再运行 `node scripts/gen-landmarks.mjs <本地地址>` 用上面的统一提示词逐张生成：Pollinations 匿名额度约三分钟一张，输出 940 × 627、右下角带水印，脚本在浏览器里裁掉底部 47 px 与两侧，得到 870 × 580 的 PNG 直接写入对应文件夹。脚本会跳过已有真实封面的城市，中断后重跑即可续做；原图留在 `qa/gen/<键>.jpg`。模型偶尔会把图画成"带框的照片"（框线在图内，首回裁切切不掉）：用 `node scripts/recrop-landmark.mjs <本地地址> <键> [内边距]` 从原图按更大内边距重裁即可，不必重新生成。
