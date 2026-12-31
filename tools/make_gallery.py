# 整理并录制小窝全部动作的纯 gif 图库，并自动生成目录页。
import argparse
import base64
import functools
import http.server
import io
import os
import shutil
import socketserver
import threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PREVIEW_DIR = os.path.join(ROOT, 'art', 'preview')
GALLERY_DIR = os.path.join(ROOT, 'gallery')

# 分类目录与展示顺序。
CATEGORIES = [
    ('01-basic', '基础动作与日常反应', '走路，理毛，伸懒腰，点击，拎起，鱼缸双人和面板进场打招呼。'),
    ('02-duo', '双人碰面与日常互动', '地面碰面，缸沿看鱼，生闷气和好，打嗝撞背，学吐泡泡和抢亮片。'),
    ('03-mouse', '鼠标互动', '乌鸦吃醋护小鱼，给鼠标送小礼物，以及装作不在意鼠标。'),
    ('04-hats', '帽子互动', '戴帽反应，扶正帽子，帽子飞走，帽尖碰碰和圣诞帽挂袜子彩蛋。'),
    ('05-feed-props', '喂食，小物件与亮片', '吃浆果，啄花生碎屑，吃饱扭头，撒鱼食，搬罐吃零食和送亮片。'),
    ('06-nest-night', '窝里，开关灯与夜间', '整理窝，打滚，盖被子，挤着坐，关灯拉窗帘和半夜起床气。'),
]

# 直接收入图库的现成单动作 gif。
EXISTING_GIFS = [
    ('01-basic', 'crow_walk.gif', '乌鸦走路与双脚蹦', '近处摇摆慢走，远处双脚蹦着赶路。', 'crow_walk.gif'),
    ('02-duo', 'sulk.gif', '生闷气与和好', '乌鸦生闷气背过去，小鱼蹭过去贴贴和好。', 'sulk.gif'),
    ('02-duo', 'hiccup.gif', '打嗝撞背', '小鱼连着打嗝，乌鸦走近轻轻撞一下背止住。', 'hiccup.gif'),
    ('02-duo', 'bubble.gif', '学吐泡泡掉羽毛', '乌鸦学小鱼鼓腮吐泡泡，憋岔气掉一根羽毛。', 'bubble.gif'),
    ('02-duo', 'stack.gif', '踩背够亮片', '小鱼踩着乌鸦背去够高处亮片。', 'stack.gif'),
    ('02-duo', 'hide.gif', '藏宝被翻出装送她', '小鱼偷翻出窝里的亮片，乌鸦装作本来就要送她。', 'hide.gif'),
    ('03-mouse', 'jealous_smoke.gif', '吃醋护小鱼冒烟版', '鼠标在旁边晃，乌鸦挡在小鱼前面气到冒烟。', 'jealous_smoke.gif'),
    ('03-mouse', 'jealous_vein.gif', '吃醋护小鱼青筋版', '鼠标在旁边晃，乌鸦护着小鱼气出井字。', 'jealous_vein.gif'),
    ('03-mouse', 'jealous_cloud.gif', '吃醋护小鱼乌云版', '鼠标在旁边晃，乌鸦挡在前面头顶乌云。', 'jealous_cloud.gif'),
    ('03-mouse', 'gift_flower_thanks.gif', '给鼠标送小花', '乌鸦从窝里叼小花放鼠标前，收下后脸红。', 'gift_flower_thanks.gif'),
    ('03-mouse', 'gift_sequin_thanks.gif', '给鼠标送亮片', '乌鸦从窝里叼亮片放鼠标前，收下后开心。', 'gift_sequin_thanks.gif'),
    ('03-mouse', 'gift_pebble_ignored.gif', '送小石子没人理', '乌鸦放好小石子等不到回应，叹口气叼回窝。', 'gift_pebble_ignored.gif'),
    ('03-mouse', 'sneak.gif', '装不在意鼠标', '假装不看鼠标，偷偷凑近轻啄一下又退开。', 'sneak.gif'),
    ('04-hats', 'santa_wear_crow.gif', '乌鸦戴圣诞帽', '闭眼甩头甩不掉，叹口气偷偷脸红。', 'santa_wear_crow.gif'),
    ('04-hats', 'santa_wear_fish.gif', '小鱼戴圣诞帽', '缩一下反应过来后开心地连蹦两下。', 'santa_wear_fish.gif'),
    ('04-hats', 'santa_hat.gif', '乌鸦扶正帽子', '看见小鱼帽子歪了，走过去用嘴扶正后脸红。', 'santa_hat.gif'),
    ('04-hats', 'santa_slip.gif', '帽子飞到小鱼头上', '乌鸦一蹦把帽子甩飞，刚好扣到小鱼头顶。', 'santa_slip.gif'),
    ('04-hats', 'santa_boop.gif', '鱼缸帽尖碰碰', '小鱼蹦出水面帽尖碰到乌鸦嘴，两只一起脸红。', 'santa_boop.gif'),
    ('04-hats', 'santa_sock.gif', '圣诞帽挂袜子彩蛋', '两只都戴圣诞帽时，乌鸦挂袜子到窗框掉亮片进缸。', 'santa_sock.gif'),
    ('05-feed-props', 'feedfish.gif', '小鱼撒娇讨喂食', '小鱼在缸里委屈讨食，乌鸦去搬鱼食罐来喂。', 'feedfish.gif'),
]

# 需要实机录制的新单动作 gif。
LIVE_SCENES = [
    {
        'cat': '01-basic',
        'file': 'preen.gif',
        'title': '乌鸦理毛',
        'desc': '站在原地转头梳理羽毛。',
        'hour': 14, 'fps': 12, 'sec': 3.6, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 58; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(20);
            Nest.fish.x = 30; Nest.fish.y = Nest.fish.floor; Nest.fish.face = 1; Nest.fish.idle(20);
            Nest.acts.preen(Nest.crow);
        """,
    },
    {
        'cat': '01-basic',
        'file': 'stretch.gif',
        'title': '伸懒腰',
        'desc': '发呆时舒展一下身子。',
        'hour': 14, 'fps': 12, 'sec': 3.2, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 48; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.face = -1; Nest.fish.idle(20);
            Nest.acts.stretch(Nest.crow);
            Nest.acts.stretch(Nest.fish);
        """,
    },
    {
        'cat': '01-basic',
        'file': 'poke.gif',
        'title': '点击反应',
        'desc': '点乌鸦歪头冒爱心，点小鱼转圈蹦跳吐泡泡。',
        'hour': 14, 'fps': 14, 'sec': 3.2, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(20);
            Nest.fish.x = 76; Nest.fish.y = Nest.fish.floor; Nest.fish.face = -1; Nest.fish.idle(20);
            Nest.after(0.15, () => Nest.acts.poke(Nest.crow));
            Nest.after(0.85, () => Nest.acts.poke(Nest.fish));
        """,
    },
    {
        'cat': '01-basic',
        'file': 'held.gif',
        'title': '鼠标拎起',
        'desc': '用鼠标拎起乌鸦和小鱼轻轻晃动，松手落回地面。',
        'hour': 14, 'fps': 14, 'sec': 3.6, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 48; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(20);
            Nest.fish.x = 72; Nest.fish.y = Nest.fish.floor; Nest.fish.face = -1; Nest.fish.idle(20);
        """,
        'script': """
            if (t >= 0.1 && t < 1.55) {
                if (Nest.crow.state !== 'held') { Nest.hand.x = 50; Nest.hand.y = 34; Nest.crow.pickUp(); }
                Nest.hand.x = 50 + Math.sin((t - 0.1) * 9) * 8;
                Nest.hand.y = 34 + Math.cos((t - 0.1) * 6) * 2;
            } else if (t >= 1.55 && Nest.crow.state === 'held') {
                Nest.crow.throwAt(50, 34, 0, 0);
            }
            if (t >= 1.8 && t < 3.25) {
                if (Nest.fish.state !== 'held') { Nest.hand.x = 72; Nest.hand.y = 34; Nest.fish.pickUp(); }
                Nest.hand.x = 72 + Math.sin((t - 1.8) * 10) * 8;
                Nest.hand.y = 34 + Math.cos((t - 1.8) * 6) * 2;
            } else if (t >= 3.25 && Nest.fish.state === 'held') {
                Nest.fish.throwAt(72, 34, 0, 0);
            }
        """,
    },
    {
        'cat': '01-basic',
        'file': 'bowl_protect.gif',
        'title': '鱼缸护着乌鸦',
        'desc': '乌鸦落进鱼缸扑腾时，小鱼游过去安抚并托一把。',
        'hour': 14, 'fps': 12, 'sec': 4.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = Nest.BOWL.x + 3; Nest.crow.y = Nest.BOWL.y + 5; Nest.crow.setState('flail');
            Nest.fish.x = Nest.BOWL.x - 3; Nest.fish.y = Nest.BOWL.y + 6; Nest.fish.setState('swim');
            Nest.acts.protect(Nest.crow, Nest.fish);
        """,
    },
    {
        'cat': '01-basic',
        'file': 'bowl_tease.gif',
        'title': '鱼缸逗乌鸦',
        'desc': '乌鸦落水扑腾时，小鱼绕着游来游去把他气到发火。',
        'hour': 14, 'fps': 12, 'sec': 4.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = Nest.BOWL.x + 3; Nest.crow.y = Nest.BOWL.y + 5; Nest.crow.setState('flail');
            Nest.fish.x = Nest.BOWL.x - 3; Nest.fish.y = Nest.BOWL.y + 6; Nest.fish.setState('swim');
            Nest.acts.tease(Nest.crow, Nest.fish);
        """,
    },
    {
        'cat': '01-basic',
        'file': 'panel_greet.gif',
        'title': '面板进场打招呼',
        'desc': '点开健康面板与衣柜小舞台时，两只分别转身迎接打招呼。',
        'hour': 14, 'fps': 12, 'sec': 4.2, 'scale': 2, 'mode': 'shell', 'sidebar': True,
        'setup': """
            Nest.feed.set('fish', 86); Nest.feed.set('crow', 88);
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 58; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 34; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            document.getElementById('bHealth').click();
        """,
        'script': """
            if (t >= 2.0 && !window.__swapped) {
                window.__swapped = true;
                document.getElementById('bWardrobe').click();
            }
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_nuzzle.gif',
        'title': '碰面蹭蹭',
        'desc': '两只在地面走拢贴近蹭蹭，头顶冒小爱心。',
        'hour': 14, 'fps': 12, 'sec': 3.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.meet.scenes.nuzzle(60, 1);
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_snuggle.gif',
        'title': '碰面贴贴',
        'desc': '走拢靠在一起闭眼安静贴一会儿。',
        'hour': 14, 'fps': 12, 'sec': 4.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.meet.scenes.snuggle(60, 1);
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_tease.gif',
        'title': '碰面轻啄逗弄',
        'desc': '乌鸦轻轻啄一下小鱼，小鱼吓一跳蹦开又落回。',
        'hour': 14, 'fps': 14, 'sec': 3.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.meet.scenes.tease(60, 1);
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_chase.gif',
        'title': '绕圈追着玩',
        'desc': '两只在屋子地面上绕着椭圆一前一后追着跑。',
        'hour': 14, 'fps': 12, 'sec': 5.6, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.meet.scenes.chase();
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_greet.gif',
        'title': '碰面同步蹦起',
        'desc': '面对面站定后一起连蹦两下打招呼。',
        'hour': 14, 'fps': 14, 'sec': 3.6, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 46; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 74; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.meet.scenes.greet(60, 1);
        """,
    },
    {
        'cat': '02-duo',
        'file': 'meet_rim.gif',
        'title': '缸沿看鱼',
        'desc': '小鱼在缸里游时，乌鸦跳上鱼缸沿低头看她。',
        'hour': 14, 'fps': 12, 'sec': 4.6, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = Nest.BOWL.x; Nest.fish.y = Nest.BOWL.y + 6; Nest.fish.dunk(12);
            Nest.crow.x = 50; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.meet.rim();
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'feed_berry.gif',
        'title': '乌鸦吃浆果',
        'desc': '浆果落到地上，乌鸦走过去叼起吃掉后开心冒爱心。',
        'hour': 14, 'fps': 12, 'sec': 4.4, 'scale': 3,
        'setup': """
            Nest.feed.demo.clearTreats();
            Nest.feed.set('crow', 35);
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 50; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(10);
            Nest.fish.x = 22; Nest.fish.y = Nest.fish.floor; Nest.fish.face = 1; Nest.fish.idle(20);
            Nest.feed.dropTreat('berry', 66, 56, 2, -10);
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'feed_crumb.gif',
        'title': '乌鸦啄花生碎屑',
        'desc': '花生碎屑落到地上，乌鸦低头连啄三下吃干净。',
        'hour': 14, 'fps': 12, 'sec': 4.6, 'scale': 3,
        'setup': """
            Nest.feed.demo.clearTreats();
            Nest.feed.set('crow', 35);
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 48; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(10);
            Nest.fish.x = 22; Nest.fish.y = Nest.fish.floor; Nest.fish.face = 1; Nest.fish.idle(20);
            Nest.feed.dropTreat('crumb', 64, 56, 2, -8);
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'feed_snub.gif',
        'title': '吃饱扭头不吃',
        'desc': '乌鸦已经吃饱时给浆果，凑近看一眼直接扭头不理。',
        'hour': 14, 'fps': 12, 'sec': 4.0, 'scale': 3,
        'setup': """
            Nest.feed.demo.clearTreats();
            Nest.feed.set('crow', 95);
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 52; Nest.crow.y = Nest.crow.floor; Nest.crow.face = 1; Nest.crow.idle(10);
            Nest.fish.x = 22; Nest.fish.y = Nest.fish.floor; Nest.fish.face = 1; Nest.fish.idle(20);
            Nest.feed.dropTreat('berry', 66, 56, 0, -8);
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'feed_fishfood.gif',
        'title': '撒鱼食喂小鱼',
        'desc': '鱼食片落进鱼缸，小鱼游着吐泡吃饱冒爱心。',
        'hour': 14, 'fps': 12, 'sec': 4.0, 'scale': 3,
        'setup': """
            Nest.feed.demo.clearTreats();
            Nest.feed.set('fish', 35);
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 76; Nest.crow.y = Nest.crow.floor; Nest.crow.face = -1; Nest.crow.idle(20);
            Nest.fish.x = Nest.BOWL.x; Nest.fish.y = Nest.BOWL.y + 6; Nest.fish.dunk(10);
            Nest.after(0.2, () => Nest.props.demo.sprinkle(4));
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'props_snack.gif',
        'title': '乌鸦搬罐开盖吃零食',
        'desc': '从木架叼下浆果罐放到桌上，撬开盖子啄着吃。',
        'hour': 14, 'fps': 10, 'sec': 6.6, 'scale': 3,
        'setup': """
            Nest.force.snackJar = 'berry';
            Nest.force.afterMeal = 'leave';
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 58; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(10);
            Nest.fish.x = 24; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.props.demo.snack();
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'props_fish_bonk.gif',
        'title': '小鱼撞柜砸哭乌鸦来哄',
        'desc': '小鱼撞柜子把鱼食罐撞下来砸头大哭，乌鸦过去蹭蹭哄好并开盖。',
        'hour': 14, 'fps': 10, 'sec': 7.6, 'scale': 3,
        'setup': """
            Nest.force.bonk = true;
            Nest.force.comfort = true;
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = 52; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(10);
            Nest.crow.x = 76; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(10);
            Nest.propsKit.fishEat(Nest.fish, 1);
        """,
    },
    {
        'cat': '05-feed-props',
        'file': 'shine_gift.gif',
        'title': '乌鸦送亮片沉缸底',
        'desc': '乌鸦叼着亮片鞠躬送给小鱼，小鱼转圈开心叼进鱼缸沉底。',
        'hour': 14, 'fps': 10, 'sec': 7.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 64; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 40; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.shine.state = 'floor'; Nest.shine.x = 72; Nest.shine.y = 79;
            Nest.shineActs.gift(Nest.crow);
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'nest_tidy.gif',
        'title': '乌鸦整理窝',
        'desc': '进窝里把小垫子往顺手的位置拽一拽铺平。',
        'hour': 18, 'fps': 12, 'sec': 4.4, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = Nest.crow.nest.x; Nest.crow.y = Nest.crow.nest.y; Nest.crow.face = Nest.crow.nest.face;
            Nest.fish.x = 40; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.acts.tidy(Nest.crow);
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'nest_roll.gif',
        'title': '小鱼窝里打滚',
        'desc': '钻进窝里左右翻滚玩耍，开心冒爱心。',
        'hour': 18, 'fps': 12, 'sec': 4.2, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = Nest.fish.nest.x; Nest.fish.y = Nest.fish.nest.y; Nest.fish.face = Nest.fish.nest.face;
            Nest.crow.x = 54; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.acts.roll(Nest.fish);
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'nest_tuck.gif',
        'title': '乌鸦替小鱼盖被子',
        'desc': '小鱼睡在窝里时，乌鸦跳进窝把小毯子拉到她身上盖好。',
        'hour': 1, 'fps': 12, 'sec': 5.8, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = Nest.fish.nest.x; Nest.fish.y = Nest.fish.nest.y; Nest.fish.settle();
            Nest.crow.x = 76; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.acts.tuckIn(Nest.crow);
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'nest_squeeze.gif',
        'title': '两只挤在窝里坐',
        'desc': '小鱼已经在窝里坐着，乌鸦也跳进去挨在一起。',
        'hour': 19, 'fps': 12, 'sec': 4.8, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = Nest.fish.nest.x; Nest.fish.y = Nest.fish.nest.y; Nest.fish.sitDown(20);
            Nest.crow.x = Nest.crow.nest.approach; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.crow.intoNest(() => Nest.acts.squeeze(Nest.crow));
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'chore_lamp_curtain.gif',
        'title': '关灯与拉窗帘',
        'desc': '乌鸦跳上书桌啄关台灯，再顺手把窗帘拉上。',
        'hour': 19, 'fps': 10, 'sec': 8.2, 'scale': 3,
        'setup': """
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.crow.x = 62; Nest.crow.y = Nest.crow.floor; Nest.crow.idle(20);
            Nest.fish.x = 30; Nest.fish.y = Nest.fish.floor; Nest.fish.idle(20);
            Nest.chores.lamp(Nest.crow, 'off', () => Nest.chores.curtain(Nest.crow, 'closed', () => Nest.crow.idle(10)));
        """,
    },
    {
        'cat': '06-nest-night',
        'file': 'night_grumpy.gif',
        'title': '半夜起床气',
        'desc': '半夜熟睡被反复拽醒，困着发火后再回窝睡觉。',
        'hour': 1, 'fps': 12, 'sec': 4.6, 'scale': 3,
        'setup': """
            Nest.force.grumpy = true;
            Nest.force.grumpyKind = 'fume';
            Nest.crow.clearActive(); Nest.fish.clearActive();
            Nest.fish.x = Nest.fish.nest.x; Nest.fish.y = Nest.fish.nest.y; Nest.fish.settle();
            Nest.crow.x = 76; Nest.crow.y = Nest.crow.floor; Nest.crow.face = -1;
            Nest.life.pulled(Nest.crow);
            Nest.life.pulled(Nest.crow);
            Nest.wake.afterPull(Nest.crow);
        """,
    },
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def load_pinned_colors():
    pinned = []
    seen = set()

    def add_rgb(rgb):
        if rgb not in seen and len(pinned) < 110:
            seen.add(rgb)
            pinned.append(rgb)

    for fn in ('crow.png', 'crow_snub.png', 'fish.png', 'fish_hungry.png', 'berry_one.png'):
        p = os.path.join(ROOT, 'assets', fn)
        if not os.path.exists(p):
            continue
        im = Image.open(p).convert('RGBA')
        for r, g, b, a in im.get_flattened_data():
            if a > 128:
                add_rgb((r, g, b))
    for hx in (
        '#2a1a10', '#5e3b27', '#75503a', '#8a6248', '#f6e7d2', '#ceb89c',
        '#ffcf4a', '#8fd2f5', '#f87e8e', '#f07a8e', '#d8333a', '#a8222c',
        '#ffffff', '#cda574', '#a9824f', '#e8a04a', '#f2c46a', '#ffe27a',
        '#e6f3f6', '#a8ddf0', '#e0524a', '#78a562',
    ):
        s = hx.lstrip('#')
        add_rgb((int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)))
    return pinned


PINNED_BASE = load_pinned_colors()


def build_palette(frames):
    pinned = list(PINNED_BASE)
    seen = set(pinned)
    idxs = sorted(set([0, len(frames) // 4, len(frames) // 2, (3 * len(frames)) // 4, len(frames) - 1]))
    strip = Image.new('RGB', (frames[0].width, frames[0].height * len(idxs)))
    for k, idx in enumerate(idxs):
        strip.paste(frames[idx], (0, k * frames[0].height))
    rem = 256 - len(pinned)
    q = strip.quantize(colors=rem, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    raw = q.getpalette()[: rem * 3]
    for i in range(0, len(raw), 3):
        rgb = (raw[i], raw[i + 1], raw[i + 2])
        if rgb not in seen and len(pinned) < 256:
            seen.add(rgb)
            pinned.append(rgb)
    while len(pinned) < 256:
        pinned.append((42, 26, 16))
    pal_im = Image.new('P', (1, 1))
    flat = []
    for r, g, b in pinned:
        flat.extend((r, g, b))
    pal_im.putpalette(flat)
    return pal_im


def save_gif(frames, frame_ms, out_path):
    pal_im = build_palette(frames)
    qframes = [f.quantize(palette=pal_im, dither=Image.Dither.NONE) for f in frames]
    # 合并相邻完全相同的帧，减小文件体积同时保持准确节拍。
    merged = []
    durs = []
    prev_bytes = None
    for qf in qframes:
        b = qf.tobytes()
        if b == prev_bytes and durs:
            durs[-1] += frame_ms
        else:
            merged.append(qf)
            durs.append(frame_ms)
            prev_bytes = b
    if durs:
        durs[-1] = max(durs[-1], 420)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    merged[0].save(
        out_path,
        save_all=True,
        append_images=merged[1:],
        duration=durs,
        loop=0,
        optimize=True,
    )
    return len(merged), os.path.getsize(out_path)


def copy_existing(only=None):
    for cat, dst_name, _, _, src_name in EXISTING_GIFS:
        slug = os.path.splitext(dst_name)[0]
        if only and slug not in only:
            continue
        src = os.path.join(PREVIEW_DIR, src_name)
        dst = os.path.join(GALLERY_DIR, cat, dst_name)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        print(f'COPY {cat}/{dst_name:28s} {os.path.getsize(dst)/1024:6.1f}KB')


def record_live(only=None):
    todo = [s for s in LIVE_SCENES if not only or os.path.splitext(s['file'])[0] in only]
    if not todo:
        return
    srv, port = start_server()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome', headless=True)
            ctx = browser.new_context(viewport={'width': 360, 'height': 260})
            page = ctx.new_page()
            page.add_init_script('(() => { localStorage.clear(); })();')
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)

            for sc in todo:
                errs.clear()
                sb = '&sidebar=1' if sc.get('sidebar') else ''
                url = f"http://127.0.0.1:{port}/index.html?preview=1&hour={sc['hour']}&warp=0{sb}"
                page.goto(url)
                page.wait_for_function('() => window.__ready === true', timeout=10000)
                page.evaluate(f"() => {{ {sc['setup']} }}")

                fps = sc['fps']
                dt = 1.0 / fps
                substeps = 2
                sub_dt = dt / substeps
                total_frames = max(2, int(round(sc['sec'] * fps)))
                scale = sc['scale']
                mode = sc.get('mode', 'room')
                script = sc.get('script', '')
                frames = []

                for i in range(total_frames):
                    t = i * dt
                    if script:
                        page.evaluate(f'(t) => {{ {script} }}', t)
                    page.evaluate(f'() => {{ for (let k = 0; k < {substeps}; k++) window.__step({sub_dt}); }}')
                    if mode == 'shell':
                        raw = page.locator('#shell').screenshot()
                        im = Image.open(io.BytesIO(raw)).convert('RGBA')
                        bg = Image.new('RGB', im.size, (42, 26, 16))
                        bg.paste(im, (0, 0), im)
                        if scale != 1:
                            bg = bg.resize((bg.width * scale, bg.height * scale), Image.NEAREST)
                        frames.append(bg)
                    else:
                        data_url = page.evaluate('() => document.getElementById("room").toDataURL()')
                        raw = base64.b64decode(data_url.split(',')[1])
                        im = Image.open(io.BytesIO(raw)).convert('RGB')
                        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
                        frames.append(im)

                out_path = os.path.join(GALLERY_DIR, sc['cat'], sc['file'])
                n_kept, size_b = save_gif(frames, int(round(1000 / fps)), out_path)
                if errs:
                    raise RuntimeError(f"{sc['file']} had JS errors: {errs}")
                if n_kept <= 2:
                    raise RuntimeError(f"{sc['file']} looks static (only {n_kept} unique frames)")
                print(f"REC  {sc['cat']}/{sc['file']:28s} uniq={n_kept:3d}/{total_frames:3d} {size_b/1024:6.1f}KB")
            browser.close()
    finally:
        srv.shutdown()


def build_readme():
    by_cat = {c[0]: [] for c in CATEGORIES}
    for cat, fn, title, desc, _ in EXISTING_GIFS:
        by_cat[cat].append((fn, title, desc))
    for sc in LIVE_SCENES:
        by_cat[sc['cat']].append((sc['file'], sc['title'], sc['desc']))

    total = sum(len(v) for v in by_cat.values())
    lines = [
        '# 小窝动作 GIF 图库',
        '',
        '## [0]说明',
        '',
        f'<0>本目录专门收录小鱼和乌鸦的动作动图，全库共 {total} 张纯 gif，不包含视频文件，也不打进 Windows 安装包。新增动作后运行根目录脚本「tools/make_gallery.py」即可自动补录并刷新本页目录。',
        '',
    ]

    for idx, (cat, name, summary) in enumerate(CATEGORIES, 1):
        items = by_cat[cat]
        lines.append(f'## [{idx}]{name}')
        lines.append('')
        lines.append(f'<0>{summary}')
        lines.append('')
        lines.append('| 预览 | 预览 |')
        lines.append('| :---: | :---: |')
        for i in range(0, len(items), 2):
            row = []
            for j in range(2):
                if i + j < len(items):
                    fn, title, desc = items[i + j]
                    rel = f'{cat}/{fn}'
                    row.append(f'![{title}]({rel})<br>**{title}**<br>{desc}')
                else:
                    row.append('')
            lines.append(f'| {row[0]} | {row[1]} |')
        lines.append('')

    readme_path = os.path.join(GALLERY_DIR, 'README.md')
    os.makedirs(GALLERY_DIR, exist_ok=True)
    with open(readme_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))
    print(f'README written: {readme_path} ({total} GIFs)')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', nargs='*', help='只重新生成指定文件名，不含扩展名')
    ap.add_argument('--readme-only', action='store_true')
    args = ap.parse_args()
    only = set(args.only) if args.only else None
    if not args.readme_only:
        copy_existing(only)
        record_live(only)
    build_readme()


if __name__ == '__main__':
    main()
