"""Sri Murugan Hill Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@place_of_worship('w389324923', 83, 17.)
def murugan_hill(s): hindu(s, 0xd9c49a, 5., False); s.gopuram(.45, 1, 7.4, 5.4, 5., 16.5, 5, 0x8f9aae, WHITEST, dy=-3); s.gopuram(-.35, .9, 8., 4.4, 5., 10., 2, 0xc07a45, (0xc9763a, 0xd98f4a, 0xe0ae62)); s.vimana(-.2, -.3, 6., 5, 12.5, (0xd98f4a, 0xe0ae62))
