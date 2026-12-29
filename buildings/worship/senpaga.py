"""Sri Senpaga Vinayagar Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

GOLDEN = (0xe0c25a, 0xd98a62, 0xe9d27a, 0xc99a3c, 0xefe2b8, 0xd07a5a)


@place_of_worship('w334111719', 54, 21.)
def senpaga(s): hindu(s, 0xe4cf8a, 5.4, False); s.gopuram(.1, 1, 11., 7., 5.6, 21., 5, 0x6d7886, (0xe6c84f, 0xe0b83c, 0xd9856a, 0xe9d680, 0xefe0a0, 0xd98f6a), dy=-3.4, body=(0xe6c84f, 0xe0b83c)); s.vimana(0, -.3, 6.6, 5.4, 14., GOLDEN)
