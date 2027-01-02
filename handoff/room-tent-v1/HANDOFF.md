# 帐篷小屋交接

图已经画好，不要重画，不要缩放。效果看「preview/rooms.png」，四张是白天，傍晚，夜里拉窗帘，夜里关灯睡觉。

## 图

「sprites/」全部放进「assets/」。

- 「tent_时段_窗帘_灯」24 张，命名跟现在的房间一样。
- 「scene_tent」是图鉴小图。
- 「tent_front_mask」帐篷布加窝沿，「tent_rim_mask」只有窝沿。不透明的格子从当前底图原样再画一遍，盖在两只前面。
- 「tent_cab_open」柜子左门打开的样子。
- 「note_paper_0–3」四种纸，其余「note_」是图案，都是 5 乘 5，纸在下图案在上。

## 登记

「Nest.ROOMS」加一行，id「tent」，prefix「tent」，thumb「scene_tent」，tip「帐篷小屋。」。

## 地点表

```js
const tent = {
  bounds: { xMin: 8, xMax: 112, ceil: 2 },
  crow: { x: 58, floor: 78, xMin: 46, xMax: 108 },
  fish: { x: 74, floor: 80, xMin: 46, xMax: 106 },
  surf: {
    desk: { y: 43, x0: 52, x1: 79, parkX: 72, snackMaxX: 70, block: { x0: 58, x1: 64 } },
    floor: { y: 79, x0: 42, x1: 114 },
  },
  nest: {
    crow: { approach: 46, x: 21, y: 80, h: 12, face: 1 },
    fish: { approach: 48, x: 27, y: 80, h: 12, face: -1 },
    frontMask: 'tent_front_mask',
    rimMask: 'tent_rim_mask',
    crowOuter: { crow: { x: 24, y: 82 }, fish: { x: 23, y: 78, showW: 9 } },
    propSpot: { x: 26, y: 78 },
    hideSpot: { x: 26, y: 76 },
    rimSpot: { x: 27, y: 77 },
    shoveSpot: { x0: 33, x1: 36, y: 74 },
    trinketSpots: [{ x: 22, y: 76 }, { x: 25, y: 76 }, { x: 28, y: 76 }],
    trinketHome: { x: 25, y: 76 },
    catch: { x0: 14, x1: 33, y: 78, landX0: 20, landX1: 28 },
    squeezeHeart: { x: 24, y: 60 },
    watchHideX: 50,
    lidTargetX: 27,
    lidEnterX: 46,
  },
  window: {
    hit: { x0: 4, x1: 46, y0: 4, y1: 48 },
    lookX: 50,
    curtainX: 58,
    stars: { crow: 50, fish: 62 },
  },
  lamp: {
    hit: { x0: 55, x1: 66, y0: 32, y1: 43 },
    pos: { x: 61, y: 38 },
    stand: { crow: 70, fish: 71 },
    bump: { x0: 63, x1: 79 },
  },
  cabinet: { x: 54, y: 48, hit: { x0: 53, x1: 79, y0: 46, y1: 60 }, openImg: 'tent_cab_open' },
  heart: { hit: { x0: 86, x1: 95, y0: 30, y1: 40 }, pixels: [[91, 32], [93, 32], [92, 33]] },
  rug: { crow: 58, fish: 74 },
  shineFloorY: 76,
  trinketFloorY: 78,
  gramo: { home: { x: 95, y: 60 }, xMin: 40, xMax: 97, ceil: 2, floorMin: 70, floorMax: 86 },
  propsHome: { fishfood: ['desk', 53], nut: ['desk', 64], berry: ['desk', 72] },
  notes: [[87, 47], [94, 49], [102, 46], [109, 48]],
};
```

桌面的 y 是照旧屋子写法填的，罐子底边要正好落在柜面上，跟预览对，差一格就改这个数。留声机也跟预览对位置。

## 跟旧屋子不一样的地方

- 没有鱼缸，没有墙上木架，没有鱼缸架，没有热杯子。
- 没有「tidyBlanket」「tuckBlanket」「tidySparkle」「stack」「sock」这些，用到它们的动作在这间屋不抽。
- 「desk.block」是台灯底座，罐子不能放在这一段，灯罩底下可以放。
- 走在帐篷前面的不盖遮罩，只盖进了窝的。
- 罐子的家在柜面上，掉了就叼回柜面。绿植没有家，这间屋不出现，回旧屋子还在。
- 窗外用图里画好的，不画云，流星和小鸟。
- 画像里的爱心就是旧屋子墙上那颗，点画像跟点爱心一样。断网时把三个格子改色，颜色用原来的两种。
- 柜子跟旧屋子的小木柜一样，点了开，打开侧边栏。

## 两种睡法

看「preview/sleep.png」，上面白天，下面夜里。图用现在的「crow_shut」「fish_shut」，不缩放。

- 左边，小鱼在外侧。坐标用表里的「nest.crow」「nest.fish」。先画乌鸦，再画小鱼，再盖「tent_front_mask」。
- 右边，乌鸦在外侧。坐标用「crowOuter」。先画小鱼，只画图左边 9 列，再盖「tent_front_mask」，再画乌鸦，最后盖「tent_rim_mask」。

后进窝的那只在外侧，一起进的随机。睡着以后不换，第二晚重新定。只有一只在窝里时，用左边那种的坐标和遮罩。
半夜醒了坐着，打哈欠这些，位置和遮罩跟当晚的睡法走。
