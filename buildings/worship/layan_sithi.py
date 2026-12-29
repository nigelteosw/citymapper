"""Sri Layan Sithi Vinayagar Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu


@place_of_worship('w240955525', 106, 18.)
def layan_sithi(s): hindu(s, 0xe4dcc2, 5., False); s.gopuram(-.3, 1, 8.4, 6., 5.2, 17.5, 5, 0x5fae9c, (0x6fb8a4, 0xe0b85a, 0xd98a7a, 0x7f9fc4, 0xe6dccb, 0x57a08e), dy=-4.); s.vimana(.25, -.2, 5.4, 5, 12., (0x9fcab8, 0xe0c88a))
