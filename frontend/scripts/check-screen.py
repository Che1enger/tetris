"""Проверяет по уменьшенному снимку (BMP), что игра показала меню, а не заставку или пустой экран."""
import struct
import sys
from collections import Counter

data = open(sys.argv[1], 'rb').read()
start, = struct.unpack_from('<I', data, 10)
width, height = struct.unpack_from('<ii', data, 18)
size = struct.unpack_from('<H', data, 28)[0] // 8
row = (width * size + 3) // 4 * 4

# Близкие оттенки считаем одним цветом
colors = Counter()
for y in range(abs(height)):
    for x in range(width):
        blue, green, red = data[start + y * row + x * size:][:3]
        colors[red // 32 * 32, green // 32 * 32, blue // 32 * 32] += 1

total = width * abs(height)
main = [(color, count / total) for color, count in colors.most_common(8)]
print('Цвета экрана:', ', '.join('#%02x%02x%02x %.1f%%' % (*color, share * 100) for color, share in main))

(red, green, blue), share = main[0]
# Верх меню тоже жёлтый, но на заставке кроме жёлтого почти ничего нет
if red > 200 and blue < 80 and share > 0.6:
    sys.exit('::error::Приложение не ушло с заставки')
if share > 0.97:
    sys.exit('::error::Экран пустой')
