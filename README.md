# fish-crow-nest

小鱼和乌鸦的桌面小窝。一个 4:3 的小木屋窗口，两只在里面散步、睡觉，陪画画的时候计时。

## 进度

第一阶段（室内）：
- [x] 木屋房间样子（art/preview/room.png）
- [x] 小鱼蹦跳、乌鸦走路和赶路
- [x] 拎起来的 10 种随机状态
- [x] 丢出去落地弹弹
- [x] 进鱼缸
- [x] 房间细化、窝、地毯
- [x] 六个时间段、窗帘、开关灯
- [x] 钻进窝里睡觉
- [x] Electron 窗口，双击 start.bat 打开：边框、天色、乌鸦慢走和赶路、小鱼蹦跳、拎起丢出、进鱼缸、睡窝和作息、窝里和鱼缸里的小段动作、亮片和小鱼的三段、丢到窝上被接住、理毛看窗外伸懒腰、点击反应、碰面互动、窗帘台灯、屋里的粒子小动静、右键菜单（置顶、自启、更新、退出）

第一阶段完成（2026-11-28）。

之后加的：
- [x] 半夜被吵醒：被拽下来、开灯、自己失眠、被另一只拱醒或扑腾醒；醒了困着，点头、眨眼、打哈欠，留在窝里或者慢吞吞下床去窗边、鱼缸边，困了点着头睡回去（art/preview/wake.mp4）

## 怎么打开

1. 电脑上要先装好 Node（18 以上）
2. 双击 start.bat；第一次会下载 Electron，等几分钟
3. 按住窗口四边拖动；右键出菜单：置顶、自启（开机自己打开）、更新（自动换成库里最新版）、退出

图有改动时，在 art/ 里运行 `python export.py` 重新导出到 assets/。
出预览视频：`python tools/preview.py 输出.mp4 '[{"title":"理毛","hour":14,"sec":4,"js":"Nest.acts.preen(Nest.crow)"}]'`（Linux 上用 CHROME=/usr/bin/google-chrome 指定浏览器）。

第二阶段（还没定先做哪个）：倒计时、饿和心情、户外、天气（有了下雨再加"一起看窗"）、窗口缩放、给窝里和鱼缸里的动作补更多专门的帧。

## 文件

- main.js：窗口（大小、位置、置顶、拖动、更新）
- preload.js：窗口和画面之间传话
- index.html、style.css：画面和右键菜单的样子
- src/assets.js 读图，util.js 几个小工具，room.js 房间和天色，ambient.js 屋里自己会动的小东西（灰、泡泡、热气、灯晕、窗外、窗帘、相框），fx.js 小粒子（灰、水花、z），creature.js 鱼和乌鸦共用的身体（蹦、拎、丢、进缸、睡窝、窝里玩），life.js 作息和两只怎么互相跟着，acts.js 编排好的小段动作（整理窝、打滚、盖被子、一起挤、鱼缸里护着他和逗他），shine.js 亮片（藏、翻出来看、小鱼拱着玩、偷偷翻出来、送给她沉到缸底），reactions.js 小动作和点击反应，wake.js 半夜被吵醒和困着醒着，meet.js 两只碰面的互动，crow.js 乌鸦，fish.js 小鱼，hand.js 屋里的鼠标，ui.js 拖窗口和菜单，main.js 主循环
- assets/：程序用的图，由 art/export.py 导出

## 说明

art/ 里是生成像素图的 Python 脚本，NOTES.md 记着定下来的参数。
动作效果参考了 [cyber-nest](https://github.com/tweetyluckless/cyber-nest)（MIT 协议）的写法。
