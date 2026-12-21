"""Build the portfolio's aggregated 30 m terrain. Run with -B; see BLUE_TERRAIN.md."""
import base64, csv, gzip, hashlib, json, sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(root / 'rustgis-benchmark/output/deps'))
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from pyproj import Transformer

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

checks = json.loads((root/'map-11-corridors/output/checks.json').read_bytes())['inputs']
for file, expected in checks.items():
    assert digest(root/'map-11-corridors'/file.replace(chr(92), '/')) == expected
atlas = root/'uls-atlas/output'
data = json.loads((atlas/'data.json').read_bytes())
meta = json.loads((atlas/'sources.json').read_bytes())
w,h = data['w'],data['h']
assert (w,h) == (894,690)
def grid(key, dtype='u1'):
    return np.frombuffer(base64.b64decode(data[key]),dtype).reshape(h,w)
water = grid('water')
land = (grid('mask')>0) & (water==0)
west,north = meta['west'],meta['north']
def xy(x,y):
    return (x-west)/30, (north-y)/30

z = nd.gaussian_filter(grid('z','<i2').astype(float)/10,1.05)
level = np.clip(np.floor(z/25),0,24)
shade = np.clip(128 + 36*(level-nd.gaussian_filter(level,2)) -
                25*np.maximum(0,nd.shift(level,(2,2),order=0)-level),45,160)
with Image.open(root/'map-08-fog/output/age65-400.tif') as im:
    assert im.size==(600,480) and im.tag_v2[33550][:2]==(50.,50.)
    assert im.tag_v2[33922][3:5]==(-49000.,166000.) and 3763 in im.tag_v2[34735]
    density = np.array(im)*1e6
assert np.isfinite(density).all() and abs(density.sum(dtype=float)*.0025-74169)<10
y,x = np.indices((h,w))
d = nd.map_coordinates(density,[(166000-north+(y+.5)*30)/50-.5,
                               (west+49000+(x+.5)*30)/50-.5],order=1)
assert (water==1).sum()>6000 and (water>1).sum()>20000
out = np.zeros((h,w,5),dtype='u1')
out[:,:,0] = np.where(land,level+1,np.where(water>0,100+water,0))
out[:,:,1] = np.where(land,shade,0)
out[:,:,2] = np.where(land,np.interp(d,[0,125,375,750,1500,3000,4000],[0,30,75,125,175,225,255]),0)
# One white relief block per occupied cell, never household-level estimates.
build = root/'map-05b-buildings/output'
floors = {}
with (build/'edificios.csv').open(encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        i = int(row['osm_way'])
        floors[i] = max(floors.get(i,0),int(row['pisos']))
with gzip.open(build/'buildings.gz') as f:
    for line in f:
        i,_,_,_,pts = json.loads(line)
        if i not in floors: continue
        a,b = xy(*(sum(axis)/len(pts) for axis in zip(*pts)))
        if 0<=a<w and 0<=b<h and land[int(b),int(a)]:
            out[int(b),int(a),3] = max(int(out[int(b),int(a),3]),min(floors[i],20))
# Use MAP 11's validated aggregation without running its rendering pipeline.
import types
tr = Transformer.from_crs(4326,3763,always_xy=True).transform
sys.modules['render'] = types.SimpleNamespace(tr=tr,west=west,north=north)
sys.path.insert(0,str(root/'map-11-corridors'))
import network, os
dest = Path(__file__).resolve().parents[1]/'assets/terrain.gz'
os.chdir(root/'map-11-corridors')
edges,end = network.read()
a,b = xy(*end)
assert land[int(b),int(a)]
roads = Image.new('L',(w,h))
pen = ImageDraw.Draw(roads)
for start,stop,n in edges:
    if n>=1000:
        pen.line([xy(*start),xy(*stop)],2 if n>=5000 else 1,4 if n>=5000 else 2)
out[:,:,4] = np.where(land,np.asarray(roads),0)
out[int(b),int(a),4] = 3
assert all(np.count_nonzero(out[:,:,k])>0 for k in range(5))
dest.write_bytes(gzip.compress(out.tobytes(),mtime=0))
assert gzip.decompress(dest.read_bytes())==out.tobytes()
print('cells, buildings, corridors, destination, bytes:',land.sum(),np.count_nonzero(out[:,:,3]),np.count_nonzero(out[:,:,4]),a,b,dest.stat().st_size)
for file in ['../csp-access/output/trajetos-bgri.geojson','../ph-gis-01/output/subseccoes.csv',dest]:
    print(Path(file).name,digest(Path(file)))
