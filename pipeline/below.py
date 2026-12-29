"""Which mapped buildings are under the ground. OpenStreetMap's layer only says what passes over what: mappers also give layer=-1 to whole buildings on a slope or under a footbridge, so a negative layer alone proves nothing."""


def buried(t): return t.get('location') == 'underground' or str(t.get('layer', '0')).startswith('-')


def doubtful(t):
    """Below ground by its layer only, with nothing else in the tags to say so."""
    if not buried(t) or t.get('building:part', 'no') != 'no' or t.get('building') == 'construction': return False
    if 'underground' in (t.get('location'), t.get('parking')) or t.get('underground') == 'yes' or t.get('tunnel') == 'yes' or str(t.get('level', '0')).startswith('-'): return False
    return t.get('building:levels', '' if 'building:levels:underground' in t else '1') not in ('', '0')


def stands(t, height, presence, covered):
    """Whether a doubtful one is a building after all: height and presence (0 to 1) are what the height raster sees there, covered is the share of it under other mapped buildings."""
    return bool(covered < .5 and (t.get('location') == 'surface' or presence > .25 and height > 2.5))
