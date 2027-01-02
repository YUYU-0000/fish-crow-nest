// 屋里爱心和帐篷小屋相机，本子互动与演播。
(() => {
  const { rnd, clamp } = Nest;
  const D = () => Nest.ROOM_SHOW_DATA;
  const inTent = () => Nest.room?.theme === 'tent';
  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const isHeartName = (n) => n === 'heart' || n === 'heart_small' || n === 'heart_dot';

  const SAVE_KEY = 'nest.roomShows';
  const PHOTOS = ['photo_back', 'photo_half', 'photo_face', 'photo_two'];
  const CAM_STEP_CLIPS = ['snap_1', 'snap_2', 'snap_3', 'find'];
  const CAM_CLIPS = new Set(['snap_1', 'snap_2', 'snap_3', 'find', 'hang']);
  const BOOK_CLIPS = ['book_star', 'book_fly', 'book_back'];
  const BOOK_CLIP_SET = new Set(BOOK_CLIPS);
  const SNACK_SPECS = {
    pudding: { id: 'pudding', clip: 'pudding_room', img: 'pudding_2_o', x: 66, y: 72, w: 8, h: 6 },
    lemoncake: { id: 'lemoncake', clip: 'lemon_room', img: 'lemoncake_2_o', x: 62, y: 71, w: 8, h: 7 },
  };
  const SNACK_CLIPS = new Set(['pudding_room', 'lemon_room']);
  const ROOM5_CLIPS = new Set(['pudding_room', 'lemon_room', 'window_heart', 'fish_hungry_cry', 'bed_fight']);
  const LIT_SPRITES = new Set([
    'camera', 'frame_paper', 'frame_drawing',
    'photo_back', 'photo_half', 'photo_face', 'photo_two',
    'book_closed', 'book_half', 'book_open',
    'plate_0_o', 'pudding_2_o', 'pudding_j0_o', 'pudding_j1_o', 'pudding_1n', 'pudding_2n',
    'pudding_air', 'pudding_air1', 'pudding_air_l', 'pudding_air_r', 'pudding_air1_l', 'pudding_air1_r',
    'lemoncake_2_o', 'lemoncake_body_o', 'lemoncake_body_p', 'lemon_1l', 'lemon_1l_p', 'lemon_2',
    'lemon_top_o', 'lemon_gulp',
    'bite_caramel_l', 'bite_caramel_ls', 'bite_caramel_r', 'bite_caramel_rs',
    'bite_custard_r', 'bite_custard_rs',
    'bite_lemon1_r', 'bite_lemon1_rs', 'bite_lemon2_r', 'bite_lemon2_rs', 'bite_lemon3_r',
    'fishfood_up', 'fishfood_side', 'fishfood_down',
    ...Array.from({ length: 23 }, (_, i) => `fog_${String(i).padStart(2, '0')}`),
  ]);
  const CAM_HOME = { x: 62, y: 75, w: 8, h: 6 };
  const CAM_FIND_X = 84;
  const BOOK_HOME = { x: 63, y: 76, w: 8, h: 6 };
  const BOOK_POSES = {
    closed: { img: 'book_closed', x: 63, y: 76, w: 8, h: 6 },
    half: { img: 'book_half', x: 62, y: 74, w: 9, h: 8 },
    open: { img: 'book_open', x: 62, y: 75, w: 11, h: 7 },
  };
  const FRAME_HIT = { x0: 86, x1: 95, y0: 30, y1: 40 };
  const HANG_DEBRIS = {
    photos: [
      ['photo_back', 33, 80, 6, 7],
      ['photo_half', 23, 80, 6, 7],
      ['photo_face', 43, 80, 6, 7],
    ],
    shadows: [
      [33, 87, 6],
      [23, 87, 6],
      [43, 87, 6],
    ],
    crumbs: [
      ['#c89446', 32, 86, 1],
      ['#c89446', 44, 84, 1],
      ['#f2cf78', 18, 85, 2],
      ['#f2cf78', 46, 87, 2],
    ],
  };

  const SLEEP_HEART_MAX = 2;
  const SLEEP_HEART_FIRST = [30, 90];
  const SLEEP_HEART_GAP = [140, 260];
  const CURIO_AUTO_WAIT = [45, 95];
  const WIN_HEART_WAIT = [80, 180];
  const HUNGRY_CRY_WAIT = [10, 22];
  const WIN_FOG_HOLD = 60;
  const WIN_FOG_STEP = 0.35;
  const WIN_FOG_FADE = ['fog_20', 'fog_21', 'fog_22'];
  const ROOM5_MAX_DAY = 2;
  const BOOK_MAX_DAY = 2;
  const BOOK_TIP = '不给看。';
  const BOOK_TIP_DUR = 4;

  const st = {
    curio: null,
    camStep: 0,
    camPhotoIdx: 0,
    camLastDay: null,
    bookLastEnd: null,
    bookDay: null,
    bookCount: 0,
    winDay: null,
    winCount: 0,
    cryDay: null,
    cryCount: 0,
  };

  function loadStore() {
    const raw = Nest.store.get(SAVE_KEY, null);
    if (!raw || typeof raw !== 'object') return;
    if (raw.curio === 'camera' || raw.curio === 'book') st.curio = raw.curio;
    if (Number.isInteger(raw.camStep)) st.camStep = clamp(raw.camStep, 0, 4);
    if (Number.isInteger(raw.camPhotoIdx)) st.camPhotoIdx = clamp(raw.camPhotoIdx, 0, Math.max(0, st.camStep - 1));
    if (typeof raw.camLastDay === 'string') st.camLastDay = raw.camLastDay;
    if (BOOK_CLIP_SET.has(raw.bookLastEnd)) st.bookLastEnd = raw.bookLastEnd;
    if (typeof raw.bookDay === 'string') st.bookDay = raw.bookDay;
    if (Number.isInteger(raw.bookCount)) st.bookCount = clamp(raw.bookCount, 0, BOOK_MAX_DAY);
    if (typeof raw.winDay === 'string') st.winDay = raw.winDay;
    if (Number.isInteger(raw.winCount)) st.winCount = clamp(raw.winCount, 0, ROOM5_MAX_DAY);
    if (typeof raw.cryDay === 'string') st.cryDay = raw.cryDay;
    if (Number.isInteger(raw.cryCount)) st.cryCount = clamp(raw.cryCount, 0, ROOM5_MAX_DAY);
  }

  function saveStore() {
    Nest.store.set(SAVE_KEY, {
      curio: st.curio,
      camStep: st.camStep,
      camPhotoIdx: st.camPhotoIdx,
      camLastDay: st.camLastDay,
      bookLastEnd: st.bookLastEnd,
      bookDay: st.bookDay,
      bookCount: st.bookCount,
      winDay: st.winDay,
      winCount: st.winCount,
      cryDay: st.cryDay,
      cryCount: st.cryCount,
    });
  }

  loadStore();

  let clip = null;
  let prep = null;
  let sleepClip = null;
  let sleepHeartDay = null;
  let sleepHeartCount = 0;
  let sleepHeartTimer = -1;

  let curioVisual = inTent() ? st.curio : null;
  let camX = CAM_HOME.x;
  let camPendingReturn = false;
  let panelOpen = false;
  let openSnap = null;
  const hideReasons = new Set();
  let visitorWasPresent = false;
  let dropAnim = null;
  const vanishes = [];
  let camHop = 0;
  let camFlash = null;
  let camEject = null;
  let hangDebris = null;
  let bookFlip = null;
  let bookTipActive = false;
  let bookTipT = 0;
  let autoTimer = -1;

  let placedSnack = null;
  let stowedSnackByLetter = null;
  let windowFog = null;
  let windowTimer = -1;
  let hungryCryTimer = -1;
  let fishJarTaken = false;
  let bedFightRollAt = -999;
  let forceSnow = null;

  const todayKey = () => new Date().toDateString() + (Nest.fakeDay || '');
  const nightKey = () => new Date(Date.now() - 12 * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
  const isCamClip = (n) => !!n && CAM_CLIPS.has(n);
  const isBookClip = (n) => !!n && BOOK_CLIP_SET.has(n);
  const isSnackClip = (n) => !!n && SNACK_CLIPS.has(n);
  const isRoom5Clip = (n) => !!n && ROOM5_CLIPS.has(n);
  const curioSuppressed = () => hideReasons.size > 0;

  function isWinterOrSnow() {
    if (typeof forceSnow === 'boolean') return forceSnow;
    if (Nest.snowing) return true;
    const m = new Date().getMonth() + 1;
    return m === 12 || m === 1 || m === 2;
  }

  function isAnniversary() {
    const now = new Date();
    return now.getMonth() === 9 && now.getDate() === 15;
  }

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function boxClipY(clipName, frameIdx, objName) {
    const list = D()?.boxClips?.[clipName];
    if (!list) return null;
    for (const r of list) {
      if (frameIdx >= r.from && frameIdx <= r.to) {
        if (r.name ? objName === r.name : objName.startsWith(r.prefix)) return r.clipY;
      }
    }
    return null;
  }

  function clearBookTip() {
    if (!bookTipActive) return;
    bookTipActive = false;
    bookTipT = 0;
    Nest.ui?.clearCustomTip?.(BOOK_TIP);
  }

  function curioMeta(id) {
    if (id === 'camera') return { img: 'camera', x: camX, y: CAM_HOME.y, w: CAM_HOME.w, h: CAM_HOME.h };
    if (id === 'book') return { img: 'book_closed', x: BOOK_HOME.x, y: BOOK_HOME.y, w: BOOK_HOME.w, h: BOOK_HOME.h };
    return null;
  }

  function spawnDrop(id, x, y, w, h, delay = 0) {
    dropAnim = { id, x, y, w, h, t: -delay, dur: 0.60 };
  }

  function spawnVanishImg(img, x, y, w, h) {
    vanishes.push({ img, x, y, w, h, t: 0, dur: 0.72 });
  }

  function spawnVanish(id, x, y) {
    const m = curioMeta(id);
    if (!m) return;
    spawnVanishImg(m.img, x, y, m.w, m.h);
  }

  function spawnHatVanish(who) {
    const hatId = Nest.hats?.get?.(who);
    if (!hatId || Nest.hats?.isTempHidden?.(who)) return false;
    const variant = who.name === 'crow' ? 'crowAir' : 'fishAir';
    const cv = Nest.hats.sprite(hatId, variant);
    if (!cv) return false;
    const flip = who.face !== who.nativeFace;
    const s = who.img || { height: who.name === 'crow' ? 14 : 11 };
    const ax = Math.round(who.x);
    const topY = Math.round(who.y - s.height);
    vanishes.push({
      canvas: cv,
      x: ax - 8,
      y: topY - 5,
      w: cv.width,
      h: cv.height,
      flip,
      starX: ax - 4,
      starY: topY - 5,
      layerY: 86,
      t: 0,
      dur: 0.72,
    });
    return true;
  }

  function stowCrowHatForPudding(animate = true) {
    if (!Nest.crow || !Nest.hats?.get?.(Nest.crow) || Nest.hats.isTempHidden(Nest.crow)) return;
    if (animate) spawnHatVanish(Nest.crow);
    Nest.hats.setTempHidden(Nest.crow, 'pudding_room', true);
  }

  function restoreCrowHatForPudding() {
    Nest.hats?.setTempHidden?.(Nest.crow, 'pudding_room', false);
  }

  function setHideReason(reason, on, animate = true) {
    const was = hideReasons.size > 0;
    if (on) hideReasons.add(reason);
    else hideReasons.delete(reason);
    const now = hideReasons.size > 0;
    if (!was && now) {
      camPendingReturn = false;
      if (inTent() && curioVisual) {
        const m = curioMeta(curioVisual);
        if (animate && m) spawnVanish(curioVisual, m.x, m.y);
        curioVisual = null;
        dropAnim = null;
        camX = CAM_HOME.x;
        camFlash = null;
        camEject = null;
        camHop = 0;
        bookFlip = null;
      }
    } else if (was && !now) {
      camPendingReturn = false;
      camX = CAM_HOME.x;
      if (inTent() && !panelOpen && st.curio) {
        curioVisual = st.curio;
        const m = curioMeta(curioVisual);
        if (animate && m) {
          const delay = vanishes.some((v) => v.t < 0.25) ? 0.26 : 0;
          spawnDrop(curioVisual, m.x, m.y, m.w, m.h, delay);
        } else {
          dropAnim = null;
        }
      }
    }
  }

  function placeSnack(id, animate = true) {
    const spec = SNACK_SPECS[id];
    if (!spec || !inTent() || Nest.visitors?.isPresent?.()) return false;
    if (placedSnack && placedSnack.id === id) return true;
    if (prep && isSnackClip(prep.clipName)) cancelPrep(null, animate);
    if (clip && isSnackClip(clip.name)) cancelClip(null, animate);
    if (placedSnack && animate) {
      spawnVanishImg(placedSnack.img, placedSnack.x, placedSnack.y, placedSnack.w, placedSnack.h);
    }
    setHideReason('snack', true, animate);
    const delay = animate && vanishes.some((v) => v.t < 0.25) ? 0.26 : 0;
    placedSnack = {
      ...spec,
      drop: animate ? { id: spec.id, x: spec.x, y: spec.y, w: spec.w, h: spec.h, t: -delay, dur: 0.60 } : null,
    };
    return true;
  }

  function clearPlacedSnack(animate = true) {
    if (placedSnack) {
      if (animate && inTent()) {
        spawnVanishImg(placedSnack.img, placedSnack.x, placedSnack.y, placedSnack.w, placedSnack.h);
      }
      placedSnack = null;
    }
    setHideReason('snack', false, animate);
  }

  function toggleSnack(id) {
    if (!SNACK_SPECS[id] || !inTent()) return false;
    const activeSame = placedSnack?.id === id || (clip && clip.name === SNACK_SPECS[id].clip) || (prep && prep.clipName === SNACK_SPECS[id].clip);
    if (activeSame) {
      if (prep && isSnackClip(prep.clipName)) cancelPrep(null, true);
      if (clip && isSnackClip(clip.name)) cancelClip(null, true);
      clearPlacedSnack(true);
      return false;
    }
    return placeSnack(id, true);
  }

  function setLetterHidden(on, animate = true) {
    if (on) {
      if (placedSnack && !clip && !prep) {
        stowedSnackByLetter = placedSnack.id;
        if (animate && inTent()) {
          spawnVanishImg(placedSnack.img, placedSnack.x, placedSnack.y, placedSnack.w, placedSnack.h);
        }
        placedSnack = null;
      }
      setHideReason('letter', true, animate);
    } else {
      const restoreSnack = stowedSnackByLetter;
      stowedSnackByLetter = null;
      if (restoreSnack && inTent() && !Nest.visitors?.isPresent?.()) {
        const spec = SNACK_SPECS[restoreSnack];
        if (spec) {
          hideReasons.add('snack');
          const delay = animate && vanishes.some((v) => v.t < 0.25) ? 0.26 : 0;
          placedSnack = {
            ...spec,
            drop: animate ? { id: spec.id, x: spec.x, y: spec.y, w: spec.w, h: spec.h, t: -delay, dur: 0.60 } : null,
          };
        }
      } else if (!placedSnack) {
        hideReasons.delete('snack');
      }
      setHideReason('letter', false, animate);
    }
  }

  function releaseFishJar(toFloor = false) {
    if (!fishJarTaken) return;
    fishJarTaken = false;
    if (toFloor && inTent()) {
      Nest.props?.placeJarOnFloor?.('fishfood', 69);
    } else {
      Nest.props?.setShowState?.('fishfood', { hidden: false, locked: false });
    }
  }

  function syncFishJar(fr) {
    if (!fishJarTaken || !fr) return;
    if (fr.some((o) => o[0].startsWith('fishfood_'))) {
      Nest.props?.setShowState?.('fishfood', { hidden: true, locked: true });
    }
  }

  function cancelCurioActivity(id) {
    if (id === 'camera') {
      if (prep && isCamClip(prep.clipName)) cancelPrep();
      if (clip && isCamClip(clip.name)) cancelClip();
      camPendingReturn = false;
      camX = CAM_HOME.x;
      camFlash = null;
      camEject = null;
      camHop = 0;
    } else if (id === 'book') {
      if (prep && isBookClip(prep.clipName)) cancelPrep();
      if (clip && isBookClip(clip.name)) cancelClip();
      bookFlip = null;
      clearBookTip();
    }
  }

  function applyVisualCurio(prevId, nextId) {
    if (prevId === nextId) return;
    const hadVisual = inTent() && !curioSuppressed() && prevId && curioVisual === prevId;
    if (prevId) {
      if (hadVisual) {
        const m = curioMeta(prevId);
        if (m) spawnVanish(prevId, m.x, m.y);
      }
      cancelCurioActivity(prevId);
    }
    curioVisual = inTent() && !curioSuppressed() ? nextId : null;
    dropAnim = null;
    if (curioVisual) {
      if (curioVisual === 'camera') camX = CAM_HOME.x;
      const m = curioMeta(curioVisual);
      if (m) spawnDrop(curioVisual, m.x, m.y, m.w, m.h, hadVisual ? 0.26 : 0);
    }
    autoTimer = -1;
  }

  function setCurio(id) {
    const next = id === 'camera' || id === 'book' ? id : null;
    if (st.curio === next) return st.curio;
    const prev = st.curio;
    st.curio = next;
    saveStore();
    if (!panelOpen) applyVisualCurio(prev, next);
    else if (prev && prev !== next) {
      if (prev === 'camera') {
        if (prep && isCamClip(prep.clipName)) cancelPrep();
        if (clip && isCamClip(clip.name)) cancelClip();
      } else if (prev === 'book') {
        if (prep && isBookClip(prep.clipName)) cancelPrep();
        if (clip && isBookClip(clip.name)) cancelClip();
      }
    }
    return st.curio;
  }

  function toggleCurio(id) {
    return setCurio(st.curio === id ? null : id);
  }

  function beginPanel() {
    openSnap = st.curio;
    panelOpen = true;
  }

  function endPanel() {
    if (!panelOpen) return;
    panelOpen = false;
    const was = openSnap;
    openSnap = null;
    if (was !== st.curio) {
      applyVisualCurio(was, st.curio);
    } else if (inTent() && !curioSuppressed() && curioVisual !== st.curio) {
      applyVisualCurio(curioVisual, st.curio);
    }
  }

  function gramoAtTentHome() {
    const g = Nest.gramo;
    if (!g || !g.isVisualPlaced?.()) return true;
    return g.item.state === 'rest' && Math.round(g.item.x) === 95 && Math.round(g.item.y) === 61;
  }

  function canStartRoom5(allowBedtime = false) {
    if (!inTent() || clip || prep) return false;
    if (Nest.visitors?.isPresent?.()) return false;
    if (!allowBedtime && Nest.visitors?.nearBedtime?.()) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return false;
    if (!gramoAtTentHome()) return false;
    if (!Nest.crow || !Nest.fish) return false;
    for (const c of Nest.creatures) {
      if (c.state === 'held' || c.carrying) return false;
      if (Nest.feed?.isEating?.(c)) return false;
      if (!allowBedtime) {
        if (!c.isFree() || c.inBed() || c.inNest() || Nest.life?.sleepy?.(c)) return false;
      } else if (c === Nest.crow) {
        if (!c.isFree() || c.inBed() || c.inNest()) return false;
      } else if (!c.isFree() && !(c.inBed() && !c.floorBed)) {
        return false;
      }
    }
    return true;
  }

  function canStartCurioShow() {
    if (placedSnack) return false;
    return canStartRoom5(false);
  }

  function heartGiftSpotBlocked() {
    if (!Nest.crow || !Nest.fish) return true;
    if (clip || prep || placedSnack || Nest.visitors?.isClipPlaying?.() || Nest.visitors?.isPrepping?.()) return true;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return true;
    for (const c of Nest.creatures) {
      if (c.state === 'held' || c.inBed() || c.inNest() || Nest.life?.sleepy?.(c)) return true;
    }
    if (Nest.visitors?.isBlockedRange?.(50, 62) || Nest.visitors?.isBlockedRange?.(76, 92)) return true;
    const g = Nest.gramo;
    if (g && g.isVisualPlaced?.() && g.item.state === 'rest') {
      const gx0 = g.item.x, gx1 = g.item.x + 20;
      if ((gx1 > 50 && gx0 < 62) || (gx1 > 76 && gx0 < 92)) return true;
    }
    for (const p of Nest.props?.items || []) {
      if (p.on !== 'floor') continue;
      const px0 = p.x, px1 = p.x + p.w;
      if ((px1 > 50 && px0 < 62) || (px1 > 76 && px0 < 92)) return true;
    }
    return false;
  }

  function heartGiftBlocked() {
    if (heartGiftSpotBlocked()) return true;
    for (const c of Nest.creatures) {
      if (!c.isFree()) return true;
    }
    return false;
  }

  function syncCreaturesToFrame(fr) {
    if (!fr) return;
    const cf = findInFrame(fr, isCrowName);
    const ff = findInFrame(fr, isFishName);
    if (cf && Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.x = cf[1] + cf[3] / 2;
      Nest.crow.y = cf[2] + cf[4];
      Nest.crow.face = cf[5] ? -1 : 1;
      Nest.crow.pose = { roomShow: true, img: cf[0], floor: cf[2] + cf[4] >= 70 };
    }
    if (ff && Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.x = ff[1] + ff[3] / 2;
      Nest.fish.y = ff[2] + ff[4];
      Nest.fish.face = ff[5] ? 1 : -1;
      Nest.fish.pose = { roomShow: true, img: ff[0], floor: ff[2] + ff[4] >= 70 };
    }
  }

  function releaseCreatures(lastFr, skipWho = null) {
    const cf = findInFrame(lastFr, isCrowName);
    const ff = findInFrame(lastFr, isFishName);
    if (skipWho) { skipWho.pose = null; skipWho.act = null; }
    if (Nest.crow && Nest.crow !== skipWho && Nest.crow.state !== 'held') {
      Nest.crow.setState('idle');
      Nest.crow.pose = null;
      Nest.crow.act = null;
      Nest.crow.x = clamp(cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x, Nest.crow.xMin, Nest.crow.xMax);
      Nest.crow.y = Nest.crow.floor;
      Nest.crow.face = cf ? (cf[5] ? -1 : 1) : Nest.crow.face;
      Nest.crow.sq = Nest.crow.sqv = 0;
      Nest.crow.idle(rnd(1.2, 2.6));
    }
    if (Nest.fish && Nest.fish !== skipWho && Nest.fish.state !== 'held') {
      Nest.fish.setState('idle');
      Nest.fish.pose = null;
      Nest.fish.act = null;
      Nest.fish.x = clamp(ff ? Math.round(ff[1] + ff[3] / 2) : Nest.fish.x, Nest.fish.xMin, Nest.fish.xMax);
      Nest.fish.y = Nest.fish.floor;
      Nest.fish.face = ff ? (ff[5] ? 1 : -1) : Nest.fish.face;
      Nest.fish.sq = Nest.fish.sqv = 0;
      Nest.fish.idle(rnd(1.2, 2.6));
    }
  }

  function returnCameraHome(animate = true) {
    camPendingReturn = false;
    if (camX === CAM_HOME.x) return;
    const oldX = camX;
    camX = CAM_HOME.x;
    if (animate && inTent() && curioVisual === 'camera' && !curioSuppressed()) {
      spawnVanish('camera', oldX, CAM_HOME.y);
      spawnDrop('camera', CAM_HOME.x, CAM_HOME.y, CAM_HOME.w, CAM_HOME.h, 0.26);
    } else {
      dropAnim = null;
    }
  }

  function isCamHomeClear() {
    const x0 = CAM_HOME.x - 2;
    const x1 = CAM_HOME.x + CAM_HOME.w + 2;
    for (const c of Nest.creatures || []) {
      if (c.inNest() || c.inBed() || c.state === 'held' || c.y < 64) continue;
      if (c.x + 8 > x0 && c.x - 8 < x1) return false;
    }
    return true;
  }

  function restoreAfterHeartGift(animate = true) {
    setHideReason('heart_gift', false, animate);
  }

  function startClip(name, opts = null) {
    const cdata = D()?.clips?.[name];
    if (!cdata) return false;
    camFlash = null;
    camEject = null;
    camHop = 0;
    bookFlip = null;
    if (name === 'find' || name === 'hang') camX = CAM_FIND_X;
    if (name === 'pudding_room') stowCrowHatForPudding(false);
    if (name === 'fish_hungry_cry' && !fishJarTaken) {
      fishJarTaken = true;
      Nest.props?.setShowState?.('fishfood', { locked: true, hidden: false });
    }
    if (Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.clearActive(false);
      Nest.crow.play({ dur: 9999, step() {}, pose: { roomShow: true, floor: true } });
    }
    if (Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.clearActive(false);
      Nest.fish.play({ dur: 9999, step() {}, pose: { roomShow: true, floor: true } });
    }
    clip = {
      name,
      fps: cdata.fps,
      frames: cdata.frames,
      t: 0,
      frame: 0,
      opts: opts || {},
    };
    syncCreaturesToFrame(cdata.frames[0]);
    if (name === 'fish_hungry_cry') syncFishJar(cdata.frames[0]);
    return true;
  }

  function finishClip() {
    const c = clip;
    if (!c) return;
    if (c.name === 'find') {
      const nextData = D()?.clips?.hang;
      if (nextData) {
        clip = {
          name: 'hang',
          fps: nextData.fps,
          frames: nextData.frames,
          t: 0,
          frame: 0,
          opts: c.opts,
        };
        syncCreaturesToFrame(nextData.frames[0]);
        return;
      }
    }
    const lastFr = c.frames[c.frames.length - 1];
    clip = null;
    if (c.name === 'bed_fight') {
      Nest.life?.commitBedFightSleep?.(!!c.opts.isNap);
      setHideReason('room5', false, true);
      return;
    }
    releaseCreatures(lastFr);
    if (c.name === 'heart_gift') {
      restoreAfterHeartGift(true);
      Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
      return;
    }
    if (isSnackClip(c.name)) {
      if (c.name === 'pudding_room') restoreCrowHatForPudding();
      spawnVanishImg('plate_0_o', 62, 73, 8, 5);
      placedSnack = null;
      setHideReason('snack', false, true);
      Nest.feed?.eat?.(Nest.crow, 18);
      Nest.feed?.eat?.(Nest.fish, 18);
      return;
    }
    if (c.name === 'window_heart') {
      const dk = todayKey();
      if (st.winDay !== dk) { st.winDay = dk; st.winCount = 0; }
      st.winCount = Math.min(ROOM5_MAX_DAY, st.winCount + 1);
      saveStore();
      if (inTent() && Nest.room.curt === 'open') windowFog = { t: 0, hold: WIN_FOG_HOLD, step: WIN_FOG_STEP };
      setHideReason('room5', false, true);
      Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
      return;
    }
    if (c.name === 'fish_hungry_cry') {
      const dk = todayKey();
      if (st.cryDay !== dk) { st.cryDay = dk; st.cryCount = 0; }
      st.cryCount = Math.min(ROOM5_MAX_DAY, st.cryCount + 1);
      saveStore();
      releaseFishJar(true);
      Nest.feed?.eat?.(Nest.fish, 20);
      setHideReason('room5', false, true);
      return;
    }
    const doneStep = { snap_1: 1, snap_2: 2, snap_3: 3, hang: 4 }[c.name];
    if (doneStep) {
      if (doneStep > st.camStep) st.camStep = doneStep;
      st.camPhotoIdx = clamp(doneStep - 1, 0, Math.max(0, st.camStep - 1));
      st.camLastDay = todayKey();
      saveStore();
      if (c.name === 'hang') {
        hangDebris = { t: 0, hold: 2.2, fade: 1.0 };
        if (inTent() && curioVisual === 'camera' && !curioSuppressed()) {
          camX = CAM_FIND_X;
          camPendingReturn = true;
        } else {
          returnCameraHome(false);
        }
      }
      Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
      return;
    }
    if (isBookClip(c.name)) {
      const dk = todayKey();
      if (st.bookDay !== dk) { st.bookDay = dk; st.bookCount = 0; }
      st.bookCount = Math.min(BOOK_MAX_DAY, st.bookCount + 1);
      st.bookLastEnd = c.name;
      saveStore();
      Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
    }
  }

  function cancelClip(skipWho = null, animate = true) {
    if (!clip) return;
    const name = clip.name;
    const wasCam = isCamClip(name);
    const wasHeart = name === 'heart_gift';
    const wasSnack = isSnackClip(name);
    const wasRoom5 = isRoom5Clip(name) && !wasSnack;
    const fr = clip.frames[Math.min(clip.frame, clip.frames.length - 1)];
    clip = null;
    if (name === 'pudding_room') restoreCrowHatForPudding();
    if (name === 'fish_hungry_cry') releaseFishJar(false);
    releaseCreatures(fr, skipWho);
    if (wasSnack) {
      if (animate && inTent()) {
        const foodObj = fr.find((o) => /^(plate_|pudding_|lemoncake_|lemon_)/.test(o[0]));
        if (foodObj) spawnVanishImg(foodObj[0], foodObj[1], foodObj[2], foodObj[3], foodObj[4]);
        else spawnVanishImg('plate_0_o', 62, 73, 8, 5);
      }
      placedSnack = null;
      setHideReason('snack', false, animate);
    }
    if (wasRoom5) setHideReason('room5', false, animate);
    if (wasCam) returnCameraHome(animate);
    if (wasHeart) restoreAfterHeartGift(animate);
  }

  function startCurioPrep(clipName, opts = null) {
    const cdata = D()?.clips?.[clipName];
    if (!cdata || !Nest.crow || !Nest.fish) return false;
    const f0 = cdata.frames[0];
    const cf = findInFrame(f0, isCrowName);
    const ff = findInFrame(f0, isFishName);
    const crowTx = cf ? clamp(Math.round(cf[1] + cf[3] / 2), Nest.crow.xMin, Nest.crow.xMax) : Nest.crow.x;
    const fishTx = ff ? clamp(Math.round(ff[1] + ff[3] / 2), Nest.fish.xMin, Nest.fish.xMax) : Nest.fish.x;
    const crowFace = cf ? (cf[5] ? -1 : 1) : 1;
    const fishFace = ff ? (ff[5] ? 1 : -1) : -1;

    camFlash = null;
    camEject = null;
    camHop = 0;
    bookFlip = null;

    let waitCamDrop = false;
    if (clipName === 'find' && camX !== CAM_FIND_X) {
      if (inTent() && curioVisual === 'camera' && !curioSuppressed()) {
        spawnVanish('camera', camX, CAM_HOME.y);
        camX = CAM_FIND_X;
        spawnDrop('camera', CAM_FIND_X, CAM_HOME.y, CAM_HOME.w, CAM_HOME.h, 0.26);
        waitCamDrop = true;
      } else {
        camX = CAM_FIND_X;
      }
    }

    prep = {
      clipName,
      opts: opts || {},
      crowTx,
      crowFace,
      fishTx,
      fishFace,
      crowDone: false,
      fishDone: false,
      waitCamDrop,
      waitVanish: false,
      t: 0,
    };

    const pRef = prep;
    const holdAt = (c, face, key) => {
      if (prep !== pRef) return;
      c.face = face;
      pRef[key] = true;
      c.play({ dur: 12, step() {}, pose: { floor: true } });
    };

    Nest.crow.clearActive(false);
    Nest.fish.clearActive(false);
    if (Math.abs(Nest.crow.x - crowTx) < 1.5) holdAt(Nest.crow, crowFace, 'crowDone');
    else Nest.crow.goTo(crowTx, () => holdAt(Nest.crow, crowFace, 'crowDone'));

    if (Math.abs(Nest.fish.x - fishTx) < 1.5) holdAt(Nest.fish, fishFace, 'fishDone');
    else Nest.fish.goTo(fishTx, () => holdAt(Nest.fish, fishFace, 'fishDone'));

    return true;
  }

  function startRoom5Prep(clipName, opts = null) {
    const cdata = D()?.clips?.[clipName];
    if (!cdata || !Nest.crow || !Nest.fish || !inTent()) return false;
    const f0 = cdata.frames[0];
    const cf = findInFrame(f0, isCrowName);
    const ff = findInFrame(f0, isFishName);
    const isBed = clipName === 'bed_fight';
    const isSnack = isSnackClip(clipName);

    if (!isSnack) {
      if (placedSnack) clearPlacedSnack(true);
      setHideReason('room5', true, true);
    }
    if (clipName === 'pudding_room') stowCrowHatForPudding(true);
    if (clipName === 'fish_hungry_cry') {
      fishJarTaken = true;
      Nest.props?.setShowState?.('fishfood', { locked: true, hidden: false });
    }

    const crowTx = cf ? clamp(Math.round(cf[1] + cf[3] / 2), Nest.crow.xMin, Nest.crow.xMax) : Nest.crow.x;
    const crowFace = cf ? (cf[5] ? -1 : 1) : 1;
    const fishTx = ff ? clamp(Math.round(ff[1] + ff[3] / 2), Nest.fish.xMin, Nest.fish.xMax) : Nest.fish.x;
    const fishFace = ff ? (ff[5] ? 1 : -1) : -1;

    prep = {
      clipName,
      opts: opts || {},
      crowTx,
      crowFace,
      fishTx,
      fishFace,
      crowDone: false,
      fishDone: false,
      waitCamDrop: false,
      waitVanish: vanishes.length > 0,
      allowBedtime: isBed,
      t: 0,
    };

    const pRef = prep;
    const holdFloor = (c, face, key) => {
      if (prep !== pRef) return;
      c.face = face;
      pRef[key] = true;
      c.play({ dur: 14, step() {}, pose: { floor: true } });
    };
    const holdFishInNest = () => {
      if (prep !== pRef) return;
      Nest.fish.x = 23;
      Nest.fish.y = 80;
      Nest.fish.face = 1;
      Nest.fish.floorBed = false;
      pRef.fishDone = true;
      Nest.fish.play({ dur: 14, step() {}, pose: { nest: true, img: 'fish_shut' } });
    };

    const ch = Nest.propsKit?.crowHelpers;
    Nest.crow.clearActive(false);
    const walkCrow = () => {
      if (prep !== pRef) return;
      if (Math.abs(Nest.crow.x - crowTx) < 1.5) holdFloor(Nest.crow, crowFace, 'crowDone');
      else Nest.crow.goTo(crowTx, () => holdFloor(Nest.crow, crowFace, 'crowDone'));
    };
    if (Nest.crow.inNest()) Nest.crow.outOfNest(walkCrow);
    else if (ch?.atDesk?.(Nest.crow)) ch.offDesk(Nest.crow, walkCrow);
    else walkCrow();

    if (isBed) {
      const n = Nest.fish.nest;
      const inAlready = Nest.fish.inNest();
      Nest.fish.clearActive(false);
      if (inAlready) {
        const x0 = Math.round(Nest.fish.x);
        const y0 = Math.round(Nest.fish.y);
        const steps = Math.max(Math.abs(23 - x0), Math.abs(80 - y0));
        if (steps === 0) {
          holdFishInNest();
        } else {
          const stepDur = 0.12;
          let acc = 0;
          Nest.fish.x = x0;
          Nest.fish.y = y0;
          Nest.fish.face = 23 < x0 ? -1 : 1;
          Nest.fish.play({
            dur: steps * stepDur + 0.05,
            pose: { nest: true, img: 'fish_shut' },
            step(t, dt, w) {
              if (prep !== pRef) { w.act.dur = 0; return; }
              acc += dt;
              while (acc >= stepDur && (Math.round(w.x) !== 23 || Math.round(w.y) !== 80)) {
                acc -= stepDur;
                const wx = Math.round(w.x), wy = Math.round(w.y);
                if (wx !== 23) w.x = wx + Math.sign(23 - wx);
                if (wy !== 80) w.y = wy + Math.sign(80 - wy);
              }
              if (Math.round(w.x) === 23 && Math.round(w.y) === 80) w.act.dur = 0;
            },
            done: holdFishInNest,
          });
        }
      } else if (n) {
        const land = () => {
          if (prep !== pRef) return;
          Nest.fish.jumpTo(23, 80, 0.5, n.h, holdFishInNest, true);
        };
        if (Math.abs(Nest.fish.x - n.approach) < 1.5) land();
        else Nest.fish.goTo(n.approach, land);
      } else {
        holdFishInNest();
      }
    } else {
      Nest.fish.clearActive(false);
      const walkFish = () => {
        if (prep !== pRef) return;
        if (Math.abs(Nest.fish.x - fishTx) < 1.5) holdFloor(Nest.fish, fishFace, 'fishDone');
        else Nest.fish.goTo(fishTx, () => holdFloor(Nest.fish, fishFace, 'fishDone'));
      };
      if (Nest.fish.inNest()) Nest.fish.outOfNest(walkFish);
      else walkFish();
    }
    return true;
  }

  function tryBedFight(caller, isNap) {
    if (!canStartRoom5(true)) return false;
    if (!('bedFight' in Nest.force) && Nest.clock - bedFightRollAt < 60) return false;
    bedFightRollAt = Nest.clock;
    if (!Nest.roll(0.3, 'bedFight')) return false;
    return startRoom5Prep('bed_fight', { isNap: !!isNap });
  }

  function cancelPrep(skipWho = null, animate = true) {
    if (!prep) return;
    const name = prep.clipName;
    const wasCam = isCamClip(name);
    const wasHeart = name === 'heart_gift';
    const wasRoom5 = isRoom5Clip(name) && !isSnackClip(name);
    prep = null;
    if (name === 'pudding_room') restoreCrowHatForPudding();
    if (name === 'fish_hungry_cry') releaseFishJar(false);
    for (const c of [Nest.crow, Nest.fish]) {
      if (!c || c === skipWho || c.state === 'held') continue;
      const wasInNest = animate && name === 'bed_fight' && c.inNest();
      c.clearActive(false);
      c.pose = null;
      c.act = null;
      c.floorBed = false;
      if (wasInNest && c.nest) {
        c.pose = { nest: true };
        c.outOfNest(() => c.idle(rnd(1, 2)));
      } else {
        c.x = clamp(c.x, c.xMin, c.xMax);
        c.y = c.floor;
        c.idle(rnd(1, 2));
      }
    }
    if (wasRoom5) setHideReason('room5', false, animate);
    if (wasCam) returnCameraHome(animate);
    if (wasHeart) restoreAfterHeartGift(animate);
  }

  function startHeartGift() {
    if (inTent() && curioVisual && !curioSuppressed()) {
      setHideReason('heart_gift', true, true);
      if (Nest.crow && Nest.crow.state !== 'held') {
        Nest.crow.clearActive(false);
        Nest.crow.face = 1;
        Nest.crow.play({ dur: 3, step() {}, pose: { floor: true } });
      }
      if (Nest.fish && Nest.fish.state !== 'held') {
        Nest.fish.clearActive(false);
        Nest.fish.face = -1;
        Nest.fish.play({ dur: 3, step() {}, pose: { floor: true } });
      }
      prep = {
        clipName: 'heart_gift',
        opts: {},
        crowDone: true,
        fishDone: true,
        waitVanish: true,
        waitVanishOnly: true,
        t: 0,
      };
      return true;
    }
    return startClip('heart_gift');
  }

  function pickBookClip() {
    const pool = st.bookLastEnd ? BOOK_CLIPS.filter((n) => n !== st.bookLastEnd) : BOOK_CLIPS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function tryHeartGift(force = false) {
    if (heartGiftBlocked()) return false;
    if (!force && !isAnniversary() && Math.random() >= 0.1) return false;
    const c = Nest.crow, f = Nest.fish;
    Nest.meet.gather(58, 84, (cOk, fOk) => {
      if (!cOk() || !fOk() || heartGiftSpotBlocked()) {
        if (cOk()) c.idle();
        if (fOk()) f.idle();
        return;
      }
      startHeartGift();
    });
    return true;
  }

  function sleepHeartOffset() {
    const cur = Nest.place?.nest?.squeezeHeart;
    const ref = Nest.placeOf('tent')?.nest?.squeezeHeart;
    if (!cur || !ref) return { dx: 0, dy: 0 };
    return { dx: cur.x - ref.x, dy: cur.y - ref.y };
  }

  function startHeartSleep() {
    const cdata = D()?.clips?.heart_sleep;
    if (!cdata) return false;
    const dk = nightKey();
    if (sleepHeartDay !== dk) { sleepHeartDay = dk; sleepHeartCount = 0; }
    sleepHeartCount++;
    sleepClip = { fps: cdata.fps, frames: cdata.frames, t: 0, frame: 0 };
    return true;
  }

  function updateSleepHeart(dt) {
    const bothAsleep = !!Nest.crow?.asleepInNest?.() && !!Nest.fish?.asleepInNest?.() && Nest.hasPlace('nest');
    if (sleepClip) {
      if (!bothAsleep) { sleepClip = null; return; }
      sleepClip.t += dt;
      const target = Math.floor(sleepClip.t * sleepClip.fps);
      if (target >= sleepClip.frames.length) { sleepClip = null; return; }
      sleepClip.frame = target;
      return;
    }
    if (!bothAsleep || clip || prep || Nest.visitors?.isClipPlaying?.()) {
      sleepHeartTimer = -1;
      return;
    }
    const dk = nightKey();
    if (sleepHeartDay !== dk) { sleepHeartDay = dk; sleepHeartCount = 0; }
    if (sleepHeartCount >= SLEEP_HEART_MAX) return;
    if (sleepHeartTimer < 0) {
      sleepHeartTimer = rnd(...(sleepHeartCount === 0 ? SLEEP_HEART_FIRST : SLEEP_HEART_GAP));
    }
    sleepHeartTimer -= dt * (Nest.simScale || 1);
    if (sleepHeartTimer <= 0) {
      sleepHeartTimer = rnd(...SLEEP_HEART_GAP);
      startHeartSleep();
    }
  }

  function updateAutoRoom5(dt) {
    if (!inTent() || clip || prep || panelOpen) return;
    if (placedSnack && !placedSnack.drop) {
      if (canStartRoom5(false)) startRoom5Prep(placedSnack.clip);
      return;
    }
    if (!canStartRoom5(false)) return;
    const dk = todayKey();
    const scale = Nest.simScale || 1;

    const jar = Nest.propsKit?.byId?.('fishfood');
    const cryCnt = st.cryDay === dk ? st.cryCount : 0;
    if (cryCnt < ROOM5_MAX_DAY && Nest.feed?.isStarving?.(Nest.fish) && jar && jar.on === 'desk' && !jar.showHidden && !jar.showLocked) {
      if (hungryCryTimer < 0) hungryCryTimer = rnd(...HUNGRY_CRY_WAIT);
      hungryCryTimer -= dt * scale;
      if (hungryCryTimer <= 0) {
        hungryCryTimer = -1;
        startRoom5Prep('fish_hungry_cry');
        return;
      }
    } else {
      hungryCryTimer = -1;
    }

    const winCnt = st.winDay === dk ? st.winCount : 0;
    if (winCnt < ROOM5_MAX_DAY && isWinterOrSnow() && Nest.room.curt === 'open') {
      if (windowTimer < 0) windowTimer = rnd(...WIN_HEART_WAIT);
      windowTimer -= dt * scale;
      if (windowTimer <= 0) {
        windowTimer = -1;
        startRoom5Prep('window_heart');
      }
    } else {
      windowTimer = -1;
    }
  }

  function updateAutoCurio(dt) {
    if (!inTent() || !curioVisual || curioSuppressed() || panelOpen) {
      autoTimer = -1;
      return;
    }
    const dk = todayKey();
    let eligible = false;
    if (curioVisual === 'camera') {
      eligible = st.camStep < 4 && st.camLastDay !== dk;
    } else if (curioVisual === 'book') {
      const cnt = st.bookDay === dk ? st.bookCount : 0;
      eligible = cnt < BOOK_MAX_DAY;
    }
    if (!eligible) {
      autoTimer = -1;
      return;
    }
    if (!canStartCurioShow()) return;
    if (autoTimer < 0) {
      autoTimer = rnd(...CURIO_AUTO_WAIT);
      return;
    }
    autoTimer -= dt * (Nest.simScale || 1);
    if (autoTimer <= 0) {
      autoTimer = -1;
      const nextClip = curioVisual === 'camera' ? CAM_STEP_CLIPS[st.camStep] : pickBookClip();
      if (nextClip) startCurioPrep(nextClip);
    }
  }

  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && prep) cancelPrep(who, true);
    if (isPickUp && clip) cancelClip(who, true);
    if (isPickUp && sleepClip) sleepClip = null;
  });

  function update(dt) {
    for (let i = vanishes.length - 1; i >= 0; i--) {
      vanishes[i].t += dt;
      if (vanishes[i].t >= vanishes[i].dur) vanishes.splice(i, 1);
    }
    if (dropAnim) {
      dropAnim.t += dt;
      if (dropAnim.t >= dropAnim.dur) dropAnim = null;
    }
    if (placedSnack && placedSnack.drop) {
      placedSnack.drop.t += dt;
      if (placedSnack.drop.t >= placedSnack.drop.dur) placedSnack.drop = null;
    }
    if (windowFog) {
      if (!inTent() || Nest.room.curt !== 'open') {
        windowFog = null;
      } else {
        windowFog.t += dt;
        if (windowFog.t >= windowFog.hold + WIN_FOG_FADE.length * windowFog.step) windowFog = null;
      }
    }
    if (camHop > 0) camHop = Math.max(0, camHop - dt);
    if (camFlash) {
      camFlash.t += dt;
      if (camFlash.t >= camFlash.dur) camFlash = null;
    }
    if (camEject) {
      camEject.t += dt;
      if (camEject.t >= camEject.emerge + camEject.hold + camEject.fade) camEject = null;
    }
    if (hangDebris) {
      hangDebris.t += dt;
      if (hangDebris.t >= hangDebris.hold + hangDebris.fade) hangDebris = null;
    }
    if (bookFlip) {
      bookFlip.t += dt;
      if (bookFlip.t >= bookFlip.dur) bookFlip = null;
    }
    if (bookTipT > 0) {
      bookTipT -= dt;
      if (bookTipT <= 0) clearBookTip();
    }

    const visNow = inTent() && !!Nest.visitors?.isPresent?.();
    if (visNow !== visitorWasPresent) {
      visitorWasPresent = visNow;
      if (visNow) {
        if (prep) cancelPrep(null, false);
        if (clip) cancelClip(null, false);
        if (placedSnack) clearPlacedSnack(true);
        setHideReason('visitor', true, true);
      } else {
        setHideReason('visitor', false, true);
      }
    }

    updateSleepHeart(dt);

    if (prep) {
      prep.t += dt;
      if (prep.waitVanishOnly) {
        if (!inTent() || visitorWasPresent || Nest.crow?.state === 'held' || Nest.fish?.state === 'held'
          || Nest.crow?.inBed() || Nest.fish?.inBed() || prep.t > 3) {
          cancelPrep(null, inTent());
        } else if (vanishes.length === 0) {
          const name = prep.clipName;
          const opts = prep.opts;
          prep = null;
          startClip(name, opts);
        }
        return;
      }
      const badCurt = prep.clipName === 'window_heart' && Nest.room.curt !== 'open';
      const badBed = !prep.allowBedtime && Nest.visitors?.nearBedtime?.();
      if (!inTent() || visitorWasPresent || badCurt || badBed || !gramoAtTentHome()
        || Nest.crow?.state === 'held' || Nest.fish?.state === 'held' || prep.t > 14) {
        cancelPrep(null, inTent());
      } else if (prep.crowDone && prep.fishDone && (!prep.waitCamDrop || !dropAnim) && (!prep.waitVanish || vanishes.length === 0)) {
        const name = prep.clipName;
        const opts = prep.opts;
        prep = null;
        startClip(name, opts);
      }
      return;
    }

    if (clip) {
      if (clip.name === 'window_heart' && Nest.room.curt !== 'open') {
        cancelClip(null, true);
        return;
      }
      clip.t += dt;
      const target = Math.floor(clip.t * clip.fps);
      if (target >= clip.frames.length) {
        finishClip();
        return;
      }
      clip.frame = target;
      syncCreaturesToFrame(clip.frames[clip.frame]);
      if (clip.name === 'fish_hungry_cry') syncFishJar(clip.frames[clip.frame]);
      return;
    }

    if (camPendingReturn && inTent() && curioVisual === 'camera' && !curioSuppressed()
      && !panelOpen && !dropAnim && !camFlash && !camEject && isCamHomeClear()) {
      returnCameraHome(true);
    }

    updateAutoRoom5(dt);
    updateAutoCurio(dt);
  }

  function dropOffset(a) {
    if (!a) return { dy: 0, alpha: 1 };
    const q = a.t;
    if (q < 0) return { dy: 0, alpha: 0 };
    let dy = 0;
    if (q < 0.20) dy = -Math.round(10 * (1 - (q / 0.20) ** 2));
    else if (q < 0.38) dy = -Math.round(2 * Math.sin((Math.PI * (q - 0.20)) / 0.18));
    const alpha = Math.min(1, 0.3 + q / 0.12);
    return { dy, alpha };
  }

  function drawDropFx(ctx, a) {
    if (!a || a.t < 0.20 || a.t >= 0.60) return;
    const u = (a.t - 0.20) / 0.40;
    const dustIm = Nest.img.fx_dust;
    const starIm = Nest.img.fx_star_pale;
    if (dustIm) {
      for (const s of [-1, 1]) {
        const dx = Math.round(a.x + a.w / 2 - 1 + s * (a.w / 2 + 1 + 3 * u));
        const dy = Math.round(a.y + a.h - 2 - Math.round(2 * u));
        Nest.light.drawImage(ctx, 'fx_dust', dustIm, dx, dy, 1 - u * 0.6);
      }
    }
    if (starIm) {
      const sx = Math.round(a.x + a.w - 1);
      const sy = Math.round(a.y - 3 - Math.round(3 * u));
      ctx.save();
      ctx.globalAlpha = 1 - u * 0.5;
      ctx.drawImage(starIm, sx, sy);
      ctx.restore();
    }
  }

  function drawVanish(ctx, v) {
    if (v.t < 0.25) {
      const rise = Math.round((v.t / 0.20) * 3);
      const alpha = Math.max(0, 1 - v.t / 0.25);
      if (v.canvas) {
        const rx = Math.round(v.x), ry = Math.round(v.y - rise);
        ctx.save();
        ctx.globalAlpha *= alpha;
        if (v.flip) {
          ctx.translate(rx * 2 + v.w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(v.canvas, rx, ry);
        } else {
          ctx.drawImage(v.canvas, rx, ry);
        }
        ctx.restore();
      } else {
        const im = Nest.img[v.img];
        if (im) Nest.light.drawImage(ctx, `${v.img}_vanish`, im, Math.round(v.x), Math.round(v.y - rise), alpha);
      }
    }
    const sx0 = v.starX ?? v.x;
    const sy0 = v.starY ?? v.y;
    const offsets = [[-2, 0], [3, -3], [6, -1]];
    for (let k = 0; k < offsets.length; k++) {
      const q = v.t - 0.10 - k * 0.07;
      if (q <= 0 || q >= 0.45) continue;
      const sim = Nest.img[k % 2 ? 'fx_star_gold' : 'fx_star_pale'];
      if (!sim) continue;
      const [dx, dy] = offsets[k];
      ctx.save();
      ctx.globalAlpha = q < 0.30 ? 1 : 0.5;
      ctx.drawImage(sim, Math.round(sx0 + dx), Math.round(sy0 + dy - Math.round(q * 8)));
      ctx.restore();
    }
  }

  function bookPoseNow() {
    if (!bookFlip) return BOOK_POSES.closed;
    if (bookFlip.t < 0.1) return BOOK_POSES.half;
    if (bookFlip.t < 1.1) return BOOK_POSES.open;
    return BOOK_POSES.half;
  }

  function drawScaled(ctx, name, x, y, w, h, flip, alpha = 1) {
    const im = Nest.img[name];
    if (!im || alpha <= 0.01) return;
    const sp = w === im.width && h === im.height ? im : Nest.squash(im, w, h, name);
    ctx.save();
    if (alpha < 0.99) ctx.globalAlpha *= alpha;
    if (flip) {
      ctx.translate(Math.round(x) + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, 0, Math.round(y));
    } else {
      ctx.drawImage(sp, Math.round(x), Math.round(y));
    }
    ctx.restore();
  }

  function drawLitScaled(ctx, name, x, y, w, h, flip, alpha = 1) {
    const im = Nest.img[name];
    if (!im || alpha <= 0.01) return;
    const sp = w === im.width && h === im.height ? im : Nest.squash(im, w, h, name);
    const id = w === im.width && h === im.height ? name : `${name}_${w}x${h}`;
    if (!flip) {
      Nest.light.drawImage(ctx, id, sp, x, y, alpha);
      return;
    }
    const rx = Math.round(x), ry = Math.round(y);
    const prev = ctx.globalAlpha;
    for (const [look, a] of Nest.room.looks()) {
      const lit = Nest.light.image(id, sp, rx, ry, look);
      ctx.save();
      ctx.globalAlpha = prev * alpha * a;
      ctx.translate(rx + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(lit, 0, ry);
      ctx.restore();
    }
  }

  function drawEntry(ctx, o, dy = 0, bg = null) {
    const [name, x, rawY, w, h, flip] = o;
    if (name === 'shadow') return;
    const alpha = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 1;
    if (alpha <= 0.01) return;
    const y = rawY + dy;
    if (name === 'heart') {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      ctx.restore();
      return;
    }
    if (name === 'nest_front') {
      if (bg) ctx.drawImage(bg, x, y, w, h, x, y, w, h);
      return;
    }
    if (name === 'bg') {
      if (bg && o.length >= 9) ctx.drawImage(bg, o[7], o[8], w, h, Math.round(x), Math.round(rawY), w, h);
      return;
    }
    if (name.startsWith('px:')) {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      ctx.fillStyle = `#${name.slice(3)}`;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
      ctx.restore();
      return;
    }
    const spriteName = clip?.name === 'window_heart' && WIN_FOG_FADE.includes(name) ? 'fog_19' : name;
    if (LIT_SPRITES.has(spriteName)) {
      drawLitScaled(ctx, spriteName, x, y, w, h, flip, alpha);
      return;
    }
    drawScaled(ctx, name, x, y, w, h, flip, alpha);
    if (isCrowName(name) && Nest.crow?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.crow, Math.round(x + w / 2), Math.round(y), !!flip, name);
    } else if (isFishName(name) && Nest.fish?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.fish, Math.round(x + w / 2), Math.round(y), !!flip, name);
    }
  }

  function drawBack(ctx) {
    if (!inTent()) return;
    if (windowFog && Nest.room.curt === 'open' && (!clip || clip.name !== 'window_heart')) {
      const fogName = windowFog.t < windowFog.hold
        ? 'fog_19'
        : WIN_FOG_FADE[Math.floor((windowFog.t - windowFog.hold) / windowFog.step)];
      const fim = fogName && Nest.img[fogName];
      if (fim) Nest.light.drawImage(ctx, fogName, fim, 26, 26, 1);
    }
    if (clip && isCamClip(clip.name)) return;
    if (st.camStep >= 1) {
      const fp = Nest.img.frame_paper;
      const photoName = PHOTOS[clamp(st.camPhotoIdx, 0, st.camStep - 1)];
      const ph = Nest.img[photoName];
      if (fp) Nest.light.drawImage(ctx, 'frame_paper', fp, 87, 31);
      if (ph) Nest.light.drawImage(ctx, photoName, ph, 88, 32);
    }
    if (st.camStep >= 4) {
      const fd = Nest.img.frame_drawing;
      if (fd) Nest.light.drawImage(ctx, 'frame_drawing', fd, 69, 35);
    }
  }

  function drawShadow(ctx) {
    if (inTent() && hangDebris && (!clip || !isCamClip(clip.name))) {
      const a = hangDebris.t <= hangDebris.hold
        ? 1
        : Math.max(0, 1 - (hangDebris.t - hangDebris.hold) / hangDebris.fade);
      for (const [sx, sy, sw] of HANG_DEBRIS.shadows) {
        Nest.drawShadow(ctx, sx + sw / 2, sy, { exact: true, x: sx, w: sw, alpha: a });
      }
    }
    if (inTent() && curioVisual === 'camera' && (!clip || !isCamClip(clip.name))) {
      const dr = dropOffset(dropAnim?.id === 'camera' ? dropAnim : null);
      const lift = (camHop > 0.04 ? 1 : 0) + Math.max(0, -dr.dy);
      Nest.drawShadow(ctx, camX + 4, CAM_HOME.y + CAM_HOME.h, { half: 4, lift, alpha: dr.alpha });
    }
    if (inTent() && curioVisual === 'book' && (!clip || !isBookClip(clip.name))) {
      const dr = dropOffset(dropAnim?.id === 'book' ? dropAnim : null);
      const bp = bookPoseNow();
      Nest.drawShadow(ctx, bp.x + bp.w / 2, 82, { exact: true, x: bp.x, w: bp.w, alpha: dr.alpha });
    }
    if (inTent() && placedSnack && (!clip || !isSnackClip(clip.name))) {
      const dr = dropOffset(placedSnack.drop);
      Nest.drawShadow(ctx, placedSnack.x + placedSnack.w / 2, 78, { exact: true, x: placedSnack.x, w: placedSnack.w, alpha: dr.alpha });
    }
    if (!clip) return;
    const fr = clip.frames[clip.frame];
    for (const o of fr) {
      const [name, x, y, w, h] = o;
      if (name === 'shadow') {
        const rawA = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 0.294;
        Nest.drawShadow(ctx, x + w / 2, y, { exact: true, x, w, alpha: Math.min(1, rawA / 0.294) });
        continue;
      }
      if (name === 'camera') {
        const bot = y + h;
        Nest.drawShadow(ctx, x + w / 2, Math.max(81, bot), { half: 4, lift: Math.max(0, 81 - bot) });
        continue;
      }
      const cx = x + w / 2;
      const bot = y + h;
      if (clip.name === 'bed_fight' && cx < 38) continue;
      if (isCrowName(name)) {
        if (bot < 58) continue;
        Nest.drawShadow(ctx, cx, Math.max(79, bot), { lift: Math.max(0, 79 - bot) });
      } else if (isFishName(name)) {
        if (bot < 58) continue;
        Nest.drawShadow(ctx, cx, Math.max(Nest.fish.floor, bot), { lift: Math.max(0, 80 - bot) });
      }
    }
  }

  function drawRestingCamera(ctx) {
    const im = Nest.img.camera;
    if (!im) return;
    const dr = dropOffset(dropAnim?.id === 'camera' ? dropAnim : null);
    if (dr.alpha <= 0.01) return;
    const hopY = camHop > 0.04 ? -1 : 0;
    if (camEject) {
      const e = camEject;
      const ph = Nest.img[e.photo];
      if (ph) {
        const p = Math.min(1, e.t / e.emerge);
        const py = Math.round(e.yBase + 1 - p * 7);
        const fadeStart = e.emerge + e.hold;
        const a = e.t <= fadeStart ? 1 : Math.max(0, 1 - (e.t - fadeStart) / e.fade);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, e.yBase + 1);
        ctx.clip();
        Nest.light.drawImage(ctx, e.photo, ph, e.x, py, a);
        ctx.restore();
      }
    }
    Nest.light.drawImage(ctx, 'camera', im, camX, CAM_HOME.y + hopY + dr.dy, dr.alpha);
    if (dropAnim?.id === 'camera') drawDropFx(ctx, dropAnim);
    if (camFlash) {
      const fname = camFlash.t < camFlash.dur / 2 ? 'cam_flash_0' : 'cam_flash_1';
      const fim = Nest.img[fname];
      if (fim) ctx.drawImage(fim, Math.round(camFlash.x), Math.round(camFlash.y));
    }
  }

  function drawRestingBook(ctx) {
    const dr = dropOffset(dropAnim?.id === 'book' ? dropAnim : null);
    if (dr.alpha <= 0.01) return;
    const bp = bookPoseNow();
    const im = Nest.img[bp.img];
    if (!im) return;
    Nest.light.drawImage(ctx, bp.img, im, bp.x, bp.y + dr.dy, dr.alpha);
    if (dropAnim?.id === 'book') drawDropFx(ctx, dropAnim);
  }

  function drawRestingSnack(ctx) {
    if (!placedSnack) return;
    const dr = dropOffset(placedSnack.drop);
    if (dr.alpha <= 0.01) return;
    const im = Nest.img[placedSnack.img];
    if (!im) return;
    Nest.light.drawImage(ctx, placedSnack.img, im, placedSnack.x, placedSnack.y + dr.dy, dr.alpha);
    if (placedSnack.drop) drawDropFx(ctx, placedSnack.drop);
  }

  function drawClip(ctx, bg = null) {
    if (!clip) return;
    const fr = clip.frames[clip.frame];
    const emoOpts = clip.name === 'heart_gift' ? { skipHeart: true } : null;
    for (const o of fr) {
      if (o[0] === 'shadow') continue;
      const cy = boxClipY(clip.name, clip.frame, o[0]);
      const hatDy = Nest.hats?.emoLift?.(fr, o, clip.frame, clip.frames, null, emoOpts) || 0;
      if (cy !== null) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, cy);
        ctx.clip();
        drawEntry(ctx, o, -hatDy, bg);
        ctx.restore();
      } else {
        drawEntry(ctx, o, -hatDy, bg);
      }
    }
  }

  function collectLayers(layers, ctx, bg = null) {
    if (inTent() && hangDebris && (!clip || !isCamClip(clip.name))) {
      const a = hangDebris.t <= hangDebris.hold
        ? 1
        : Math.max(0, 1 - (hangDebris.t - hangDebris.hold) / hangDebris.fade);
      if (a > 0.01) {
        layers.push({
          y: 86.5,
          draw: () => {
            for (const [pn, px, py] of HANG_DEBRIS.photos) {
              const im = Nest.img[pn];
              if (im) Nest.light.drawImage(ctx, pn, im, px, py, a);
            }
            ctx.save();
            ctx.globalAlpha = a;
            for (const [col, cx, cy, cw] of HANG_DEBRIS.crumbs) {
              ctx.fillStyle = col;
              ctx.fillRect(cx, cy, cw, 1);
            }
            ctx.restore();
          },
        });
      }
    }
    if (inTent() && curioVisual === 'camera' && (!clip || !isCamClip(clip.name))) {
      layers.push({ y: CAM_HOME.y + CAM_HOME.h, draw: () => drawRestingCamera(ctx) });
    }
    if (inTent() && curioVisual === 'book' && (!clip || !isBookClip(clip.name))) {
      layers.push({ y: BOOK_HOME.y + BOOK_HOME.h, draw: () => drawRestingBook(ctx) });
    }
    if (inTent() && placedSnack && (!clip || !isSnackClip(clip.name))) {
      layers.push({ y: placedSnack.y + placedSnack.h, draw: () => drawRestingSnack(ctx) });
    }
    for (const v of vanishes) {
      layers.push({ y: v.layerY ?? (v.y + v.h + 0.2), draw: () => drawVanish(ctx, v) });
    }
    if (clip) {
      layers.push({ y: 79.6, draw: () => drawClip(ctx, bg) });
    }
  }

  function drawFront(ctx) {
    if (!sleepClip) return;
    const fr = sleepClip.frames[sleepClip.frame];
    const off = sleepHeartOffset();
    for (const o of fr) {
      if (isHeartName(o[0])) {
        if (o[0] === 'heart') Nest.fx.miniHeart(ctx, Math.round(o[1] + off.dx), Math.round(o[2] + off.dy));
        else drawScaled(ctx, o[0], o[1] + off.dx, o[2] + off.dy, o[3], o[4], o[5]);
      }
    }
  }

  function hitCamera(x, y) {
    if (!inTent() || curioVisual !== 'camera' || clip || prep || dropAnim) return false;
    return x >= camX - 1 && x <= camX + CAM_HOME.w + 1 && y >= CAM_HOME.y - 1 && y <= CAM_HOME.y + CAM_HOME.h + 1;
  }

  function hitBook(x, y) {
    if (!inTent() || curioVisual !== 'book' || clip || prep || dropAnim) return false;
    return x >= BOOK_HOME.x - 1 && x <= BOOK_HOME.x + BOOK_HOME.w + 1 && y >= BOOK_HOME.y - 1 && y <= BOOK_HOME.y + BOOK_HOME.h + 1;
  }

  function hitFrame(x, y) {
    if (!inTent() || st.camStep < 1 || clip) return false;
    return x >= FRAME_HIT.x0 && x <= FRAME_HIT.x1 && y >= FRAME_HIT.y0 && y <= FRAME_HIT.y1;
  }

  function click(x, y) {
    if (hitCamera(x, y)) {
      camHop = 0.14;
      camFlash = { t: 0, dur: 0.24, x: camX, y: CAM_HOME.y - 2 };
      const pool = st.camStep > 0 ? PHOTOS.slice(0, st.camStep) : ['photo_back'];
      const photo = pool[Math.floor(Math.random() * pool.length)];
      camEject = { photo, x: camX + 1, yBase: CAM_HOME.y, t: 0, emerge: 0.25, hold: 2.0, fade: 0.45 };
      return true;
    }
    if (hitBook(x, y)) {
      bookFlip = { t: 0, dur: 1.2 };
      bookTipActive = true;
      bookTipT = BOOK_TIP_DUR;
      Nest.ui?.setCustomTip?.(BOOK_TIP);
      return true;
    }
    if (hitFrame(x, y)) {
      st.camPhotoIdx = (st.camPhotoIdx + 1) % st.camStep;
      saveStore();
      return true;
    }
    return false;
  }

  function isHotspot(x, y) {
    return hitCamera(x, y) || hitBook(x, y) || hitFrame(x, y);
  }

  function onRoomLeave() {
    sleepClip = null;
    sleepHeartTimer = -1;
    if (prep) cancelPrep(null, false);
    if (clip) cancelClip(null, false);
    restoreCrowHatForPudding();
    releaseFishJar(false);
    placedSnack = null;
    stowedSnackByLetter = null;
    windowFog = null;
    windowTimer = -1;
    hungryCryTimer = -1;
    vanishes.length = 0;
    dropAnim = null;
    camFlash = null;
    camEject = null;
    camHop = 0;
    hangDebris = null;
    bookFlip = null;
    clearBookTip();
    camPendingReturn = false;
    camX = CAM_HOME.x;
    hideReasons.clear();
    visitorWasPresent = false;
    curioVisual = null;
    autoTimer = -1;
  }

  function loadRoom(theme) {
    camPendingReturn = false;
    camX = CAM_HOME.x;
    hideReasons.clear();
    visitorWasPresent = false;
    placedSnack = null;
    stowedSnackByLetter = null;
    windowFog = null;
    windowTimer = -1;
    hungryCryTimer = -1;
    curioVisual = theme === 'tent' ? st.curio : null;
    autoTimer = -1;
  }

  window.addEventListener('beforeunload', onRoomLeave);

  Nest.roomShows = {
    update,
    drawBack,
    drawShadow,
    collectLayers,
    drawFront,
    click,
    isHotspot,
    isClipPlaying: () => !!clip,
    isPrepping: () => !!prep,
    isBusy: () => !!clip || !!prep,
    hasPlacedSnack: () => !!placedSnack,
    hasVanish: () => vanishes.length > 0,
    holdsCreature: (c) => !!c && (!!clip || !!prep),
    isCurioPlaced: (id) => st.curio === id,
    getPlacedSnack: () => (placedSnack ? placedSnack.id : null),
    setCurio,
    toggleCurio,
    placeSnack,
    clearPlacedSnack,
    toggleSnack,
    setLetterHidden,
    spawnHatVanish,
    tryBedFight,
    beginPanel,
    endPanel,
    tryHeartGift,
    onRoomLeave,
    loadRoom,
    demo: {
      playHeartGift: () => startHeartGift(),
      playHeartSleep: () => startHeartSleep(),
      playClip(name, opts = null) { return startClip(name, opts); },
      placeSnack: (id) => placeSnack(id, true),
      triggerRoom5: (name, opts = null) => startRoom5Prep(name, opts),
      setSnow: (v) => { forceSnow = v === null ? null : !!v; },
      clearFog: () => { windowFog = null; },
      resetRoom5Counts() {
        st.winDay = null; st.winCount = 0; st.cryDay = null; st.cryCount = 0;
        windowTimer = -1; hungryCryTimer = -1; bedFightRollAt = -999;
        saveStore();
      },
      triggerCameraNext() {
        const nextClip = CAM_STEP_CLIPS[st.camStep];
        if (!nextClip) return false;
        return startCurioPrep(nextClip);
      },
      triggerBook(name = null) {
        return startCurioPrep(name || pickBookClip());
      },
      setFrame(idx) {
        if (!clip) return;
        clip.frame = clamp(idx, 0, clip.frames.length - 1);
        clip.t = clip.frame / clip.fps;
        syncCreaturesToFrame(clip.frames[clip.frame]);
        if (clip.name === 'fish_hungry_cry') syncFishJar(clip.frames[clip.frame]);
      },
      resetSleepCount() { sleepHeartCount = 0; sleepHeartDay = null; sleepHeartTimer = -1; },
      resetCamera() {
        st.camStep = 0; st.camPhotoIdx = 0; st.camLastDay = null;
        hangDebris = null; camFlash = null; camEject = null;
        saveStore();
      },
      resetBook() {
        st.bookLastEnd = null; st.bookDay = null; st.bookCount = 0;
        bookFlip = null; clearBookTip();
        saveStore();
      },
      clearDayLimit() {
        st.camLastDay = null; st.bookDay = null; st.bookCount = 0;
        st.winDay = null; st.winCount = 0; st.cryDay = null; st.cryCount = 0;
        saveStore();
      },
      state: () => ({
        clip: clip ? { name: clip.name, frame: clip.frame } : null,
        prep: prep ? { clipName: prep.clipName, crowDone: prep.crowDone, fishDone: prep.fishDone, waitVanish: !!prep.waitVanish } : null,
        sleepClip: sleepClip ? { frame: sleepClip.frame } : null,
        sleepHeartCount,
        isAnniversary: isAnniversary(),
        curio: st.curio,
        curioVisual,
        placedSnack: placedSnack ? { id: placedSnack.id, dropping: !!placedSnack.drop } : null,
        stowedSnackByLetter,
        windowFog: windowFog ? {
          t: windowFog.t,
          hold: windowFog.hold,
          step: windowFog.step,
          img: windowFog.t < windowFog.hold ? 'fog_19' : (WIN_FOG_FADE[Math.floor((windowFog.t - windowFog.hold) / windowFog.step)] || null),
        } : null,
        winCount: st.winCount,
        cryCount: st.cryCount,
        fishJarTaken,
        camX,
        camPendingReturn,
        camStep: st.camStep,
        camPhotoIdx: st.camPhotoIdx,
        camLastDay: st.camLastDay,
        bookLastEnd: st.bookLastEnd,
        bookDay: st.bookDay,
        bookCount: st.bookCount,
        bookFlip: bookFlip ? { t: bookFlip.t, pose: bookPoseNow().img } : null,
        bookTipT,
        hideReasons: [...hideReasons],
        visitorHidden: hideReasons.has('visitor'),
        heartGiftHidden: hideReasons.has('heart_gift'),
        vanishCount: vanishes.length,
        hasDrop: !!dropAnim,
        hasFlash: !!camFlash,
        hasEject: !!camEject,
        hasDebris: !!hangDebris,
      }),
    },
  };
})();
