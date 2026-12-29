"""Sri Srinivasa Perumal Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

BLUEST = (0x8fa3c4, 0xd98f7a, 0xe0c07a, 0x7fb0a4, 0xe6dccb, 0xb98fae, 0x9fb4d0)


@place_of_worship('w481614952', 94, 20.)
def srinivasa_perumal(s): hindu(s, 0x8fa3bd, 5., False); s.gopuram(0, 1, 11., 8., 6.4, 20., 5, 0x5f7fae, BLUEST, dy=9.); s.vimana(0, -.2, 6., 5., 12., (0xd9d3c4, 0xb9c4cc))
