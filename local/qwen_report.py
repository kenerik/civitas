"""Read-only pilot summary. Never decides whether a vote is published."""
import sqlite3, pathlib, json
root=pathlib.Path.home()/'civitas-private/qwen'
db=sqlite3.connect((root/'shadow.sqlite').as_uri()+'?mode=ro',uri=True)
db.row_factory=sqlite3.Row
rows=db.execute("""select version, count(*) as processed,
sum(flag='oversize') as too_long,
sum(flag!='none' or rules!='') as review_candidates,
round(avg(case when flag!='oversize' then seconds end),1) as mean_inference_seconds,
datetime(max(ts),'unixepoch') as last_utc
from analysis group by version""")
print(json.dumps([dict(x) for x in rows],indent=2))
