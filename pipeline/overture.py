"""Machine-detected footprints from Overture, used only where no other source has a building."""
import sys
import urllib.request
import re
import duckdb
from common import *

x = urllib.request.urlopen('https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
rel = sorted(re.findall(r'<Prefix>release/([^/<]+)/', x))[-1]
c = duckdb.connect(); c.execute("install spatial; load spatial; install httpfs; load httpfs; set s3_region='us-west-2'")
c.execute(f"""copy (select id, sources[1].dataset as dataset, sources[1].confidence as confidence, height, ST_AsWKB(geometry) as wkb
  from read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=buildings/type=building/*', hive_partitioning=1)
  where bbox.xmin between 103.59 and 104.10 and bbox.ymin between 1.15 and 1.48) to '{RAW}/overture.parquet' (format parquet)""")
open(f'{RAW}/overture.txt', 'w').write(rel)
print(rel, c.execute(f"select dataset, count(*), avg(confidence) from '{RAW}/overture.parquet' group by 1").fetchall())
