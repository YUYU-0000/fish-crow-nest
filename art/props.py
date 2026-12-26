# 能拿起来的小物件，包含浆果罐，绿植，花生罐和鱼食罐。
# 导出成 src/props_art.js，每样存一组格子和调色，程序按位置算明暗。
import os, json

GLASS = {'o': '#4A2D1C', 'W': '#D8E6E2'}
PROPS = {
    # 高玻璃罐装红浆果，粉布盖带受光一格，系着金色小绳。
    'berry': (['.hcc.', 'oscco', 'oWxxo', 'oxxyo', 'oxyxo', 'oyxxo', 'oxxxo', '.ooo.'],
              dict(GLASS, h='#EDCBC6', c='#E3B5B0', s='#C9A04A', x='#B5524A', y='#8E3E38')),
    # 一小盆绿植。
    'plant': (['.g.', 'gGg', '.g.', 'ttt', 'TTT', '.T.'],
              {'g': '#5E8A4E', 'G': '#78A562', 't': '#C27C55', 'T': '#A5613F'}),
    # 矮胖罐装花生，配木盖。
    'nut': (['.hccc.', 'occcco', 'oWxyxo', 'oxxxyo', '.oooo.'],
            dict(GLASS, h='#B0805A', c='#9A6A44', x='#CDA574', y='#A9824F')),
    # 鱼食罐，红盖黄罐，贴着一块橙色标签。
    'fishfood': (['rrrr', 'yyyy', 'yyly', 'yyyy', 'dyyy'],
                 {'r': '#C0583F', 'y': '#E9C46A', 'l': '#F28A3A', 'd': '#C9A04A'}),
    # 打开的浆果罐，布盖拿掉，罐口露出深色一圈和里面的浆果。
    'berry_open': (['oKyKo', 'oWxxo', 'oxxyo', 'oxyxo', 'oyxxo', 'oxxxo', '.ooo.'],
                   dict(GLASS, K='#5A2A24', x='#B5524A', y='#8E3E38')),
    # 摊在桌上的粉布盖，带着松开的小绳。
    'berry_lid': (['.hcc.', 'ccccs'], {'h': '#EDCBC6', 'c': '#E3B5B0', 's': '#C9A04A'}),
    # 打开的花生罐。
    'nut_open': (['oKyxKo', 'oWxyxo', 'oxxxyo', '.oooo.'],
                 dict(GLASS, K='#4A3424', x='#CDA574', y='#A9824F')),
    # 打开的鱼食罐，红盖拿掉，罐口露出深色一圈和里面的鱼食。
    'fishfood_open': (['yKfy', 'yyly', 'yyyy', 'dyyy'],
                      {'y': '#E9C46A', 'l': '#F28A3A', 'd': '#C9A04A', 'K': '#6A3A1E', 'f': '#E8A04A'}),
    # 拿下来的红盖。
    'fishfood_lid': (['.hr.', 'rrrr'], {'h': '#D8745A', 'r': '#C0583F'}),
    # 拿下来的木盖。
    'nut_lid': (['.hccc.', 'occcco'], {'o': '#4A2D1C', 'h': '#B0805A', 'c': '#9A6A44'}),
}


def write_js(path):
    data = {k: {'rows': rows, 'pal': pal} for k, (rows, pal) in PROPS.items()}
    with open(path, 'w', encoding='utf-8') as f:
        f.write('// 由 art/props.py 自动导出，不要手动修改，存着小物件的像素格子和配色，供 props.js 使用。\n')
        f.write('Nest.PROP_ART = ' + json.dumps(data, ensure_ascii=False) + ';\n')


if __name__ == '__main__':
    write_js(os.path.join('..', 'src', 'props_art.js'))
