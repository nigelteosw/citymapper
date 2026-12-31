"""The shared street-object catalogue (src/decor/objects.json), read by the pipeline scripts too."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OBJECTS = json.load(open(os.path.join(ROOT, 'src', 'decor', 'objects.json')))
CITY = OBJECTS['city']
STATION = OBJECTS['station']
ADVERTS = OBJECTS['adverts']
