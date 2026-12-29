"""Sree Maha Marriyaman Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

GOLDEN = (0xe0c25a, 0xd98a62, 0xe9d27a, 0xc99a3c, 0xefe2b8, 0xd07a5a)


@place_of_worship('w722833869', 254, 11.)
def maha_mariamman(s): hindu(s, 0xe4cf8a, 5., False, 0xe9d680); s.vimana(0, -.1, 6., 5, 11.5, GOLDEN); s.vimana(0, .5, 4.4, 5, 9.5, GOLDEN); s.vimana(0, -.65, 4.4, 5, 9.5, GOLDEN)


@place_of_worship('w722833870', 254)
def maha_mariamman_gate(s): hindu(s, 0xe4cf8a, 4.8, False, 0xe9d680); s.gopuram(0, 1, 8.6, 3.4, 4.6, 8.4, 1, 0xe0c25a, GOLDEN, dy=-1.6); s.vimana(0, -.2, 5., 4.8, 10., GOLDEN)
