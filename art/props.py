# 能拿起来的小物件（2026-11-28）：墙上木架的浆果罐、小绿植、花生罐，鱼缸架上的鱼食罐
# 原来画死在房间图里，改成单独的小物件，鱼鱼、乌鸦、小鱼都能挪；颜色同原来画在 room.py 里的那几样
# 程序要按它们在屋里的位置算明暗（src/light.js 照 room.py 的灯光写），要拿得到每一格的颜色，
# 所以不导出成图片，导出成 src/props_art.js（每样一组格子和调色）
import os, json

GLASS = {'o': '#4A2D1C', 'W': '#D8E6E2'}
PROPS = {
    # 高玻璃罐装红浆果：粉布盖（受光一格 h），系着金色小绳 s
    'berry': (['.hcc.', 'oscco', 'oWxxo', 'oxxyo', 'oxyxo', 'oyxxo', 'oxxxo', '.ooo.'],
              dict(GLASS, h='#EDCBC6', c='#E3B5B0', s='#C9A04A', x='#B5524A', y='#8E3E38')),
    # 一小盆绿植
    'plant': (['.g.', 'gGg', '.g.', 'ttt', 'TTT', '.T.'],
              {'g': '#5E8A4E', 'G': '#78A562', 't': '#C27C55', 'T': '#A5613F'}),
    # 矮胖罐装花生：木盖
    'nut': (['.hccc.', 'occcco', 'oWxyxo', 'oxxxyo', '.oooo.'],
            dict(GLASS, h='#B0805A', c='#9A6A44', x='#CDA574', y='#A9824F')),
    # 鱼食罐：红盖黄罐，贴着一块橙色标签
    'fishfood': (['rrrr', 'yyyy', 'yyly', 'yyyy', 'dyyy'],
                 {'r': '#C0583F', 'y': '#E9C46A', 'l': '#F28A3A', 'd': '#C9A04A'}),
    # 打开的浆果罐：布盖拿掉，罐口露出深色一圈，看得见里面的浆果
    'berry_open': (['oKyKo', 'oWxxo', 'oxxyo', 'oxyxo', 'oyxxo', 'oxxxo', '.ooo.'],
                   dict(GLASS, K='#5A2A24', x='#B5524A', y='#8E3E38')),
    # 摊在桌上的粉布盖，带着松开的小绳
    'berry_lid': (['.hcc.', 'ccccs'], {'h': '#EDCBC6', 'c': '#E3B5B0', 's': '#C9A04A'}),
    # 打开的花生罐
    'nut_open': (['oKyxKo', 'oWxyxo', 'oxxxyo', '.oooo.'],
                 dict(GLASS, K='#4A3424', x='#CDA574', y='#A9824F')),
    # 打开的鱼食罐：红盖拿掉，罐口露出深色一圈和里面的鱼食
    'fishfood_open': (['yKfy', 'yyly', 'yyyy', 'dyyy'],
                      {'y': '#E9C46A', 'l': '#F28A3A', 'd': '#C9A04A', 'K': '#6A3A1E', 'f': '#E8A04A'}),
    # 拿下来的红盖
    'fishfood_lid': (['.hr.', 'rrrr'], {'h': '#D8745A', 'r': '#C0583F'}),
    # 拿下来的木盖
    'nut_lid': (['.hccc.', 'occcco'], {'o': '#4A2D1C', 'h': '#B0805A', 'c': '#9A6A44'}),
}


def write_js(path):
    data = {k: {'rows': rows, 'pal': pal} for k, (rows, pal) in PROPS.items()}
    with open(path, 'w', encoding='utf-8') as f:
        f.write('// 由 art/props.py 导出，别手改：能拿起来的小物件的格子和调色（props.js 用）\n')
        f.write('Nest.PROP_ART = ' + json.dumps(data, ensure_ascii=False) + ';\n')


if __name__ == '__main__':
    write_js(os.path.join('..', 'src', 'props_art.js'))
