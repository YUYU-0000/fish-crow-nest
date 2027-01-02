// 屋子地点表，动作和物件按当前屋子读坐标。
(() => {
  const nest = {
    bounds: { xMin: 8, xMax: 112, ceil: 2 },
    crow: { x: 40, floor: 78, xMin: 12, xMax: 108 },
    fish: { x: 80, floor: 80, xMin: 14, xMax: 106 },
    surf: {
      shelf: { y: 31, x0: 69, x1: 89 },
      desk: { y: 43, x0: 47, x1: 83, parkX: 60, snackMaxX: 62 },
      stand: { y: 49, x0: 11, x1: 39 },
      floor: { y: 79, x0: 6, x1: 114 },
    },
    bowl: {
      x: 25,
      y: 39,
      r: 11,
      catchR: 10,
      catchTopOff: 6,
      spot: { x: 22, y: 47 },
      enterX: 44,
      rimApproachX: 44,
      rim: { x: 30, y: 31 },
      offRimX: 56,
      watchX: 54,
      outX: { crow: 64, fish: 46 },
      span: { x0: 17, x1: 34 },
      bubble: { x: 20, y: 43, top: 34 },
      weed: [[20, 43], [20, 44], [21, 45]],
    },
    nest: {
      crow: { approach: 92, x: 108, y: 59, h: 12, face: -1 },
      fish: { approach: 80, x: 94, y: 58, h: 13, face: 1 },
      propSpot: { x: 95, y: 58 },
      hideSpot: { x: 98, y: 54 },
      shoveSpot: { x0: 101, x1: 99, y: 52 },
      rimSpot: { x: 96, y: 56 },
      trinketSpots: [{ x: 97, y: 56 }, { x: 99, y: 56 }, { x: 101, y: 56 }],
      trinketHome: { x: 99, y: 56 },
      catch: { x0: 90, x1: 113, y: 57, landX0: 92, landX1: 111 },
      basket: { x0: 88, x1: 116, cx: 101.5, rx: 13.5, top: 54, bot: 64, flatX0: 94, flatX1: 106 },
      blanketBottom: 57,
      tidyBlanket: [
        [91, 103, 55],
        [92, 104, 55],
        [93, 105, 54],
        [94, 106, 54],
      ],
      tuckBlanket: [
        [92, 105, 53],
        [90, 103, 53],
        [88, 101, 52],
      ],
      tidySparkle: { xs: [94, 100, 105], y: 51 },
      squeezeHeart: { x: 101, y: 40 },
      stack: { crowStart: 74, fishStart: 96, jumpX: 84, backX: 98 },
      watchHideX: 78,
      lidTargetX: 100,
      lidEnterX: 84,
    },
    window: {
      hit: { x0: 3, x1: 47, y0: 3, y1: 27 },
      lookX: 48,
      curtainX: 50,
      stars: { crow: 46, fish: 36 },
      sock: { x: 14, y: 25 },
    },
    lamp: {
      hit: { x0: 52, x1: 67, y0: 16, y1: 35 },
      pos: { x: 59, y: 32 },
      stand: { crow: 68, fish: 69 },
      bump: { x0: 62, x1: 82 },
    },
    cup: { x: 52, y: 38 },
    cabinet: { x: 14, y: 54, hit: { x0: 12, x1: 38, y0: 53, y1: 63 } },
    heart: {
      x: 96,
      y: 16,
      hit: { x0: 92, x1: 111, y0: 12, y1: 27 },
      glint: [[100, 18], [104, 15], [103, 16], [105, 16], [104, 17]],
    },
    rug: { crow: 27, fish: 37 },
    shineFloorY: 76,
    trinketFloorY: 78,
    gramo: {
      home: { x: 3, y: 60 },
      xMin: 3,
      xMax: 97,
      ceil: 2,
      floorMin: 70,
      floorMax: 86,
    },
    propsHome: {
      berry: ['shelf', 70],
      plant: ['shelf', 77],
      nut: ['shelf', 82],
      fishfood: ['stand', 35],
    },
  };

  const tent = {
    bounds: { xMin: 8, xMax: 112, ceil: 2 },
    crow: { x: 58, floor: 78, xMin: 46, xMax: 108 },
    fish: { x: 74, floor: 80, xMin: 46, xMax: 106 },
    surf: {
      desk: { y: 44, x0: 52, x1: 79, parkX: 72, snackMaxX: 70, block: { x0: 58, x1: 64 } },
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
      staticSky: true,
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
    gramo: { home: { x: 95, y: 61 }, xMin: 40, xMax: 97, ceil: 2, floorMin: 70, floorMax: 86 },
    propsHome: { fishfood: ['desk', 53], nut: ['desk', 64], berry: ['desk', 72] },
    notes: [[87, 47], [94, 49], [102, 46], [109, 48]],
    boxes: true,
  };

  Nest.rooms = { nest, tent };
  Nest.placeOf = (id) => Nest.rooms[id] || nest;
  Nest.place = nest;
  Nest.hasPlace = (...keys) => {
    const p = Nest.place;
    if (!p) return false;
    for (const k of keys) {
      if (k === 'shelf' || k === 'desk' || k === 'stand' || k === 'floor') {
        if (!p.surf || !p.surf[k]) return false;
      } else if (!p[k]) {
        return false;
      }
    }
    return true;
  };
})();
