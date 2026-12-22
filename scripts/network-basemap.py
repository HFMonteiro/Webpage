"""Build the purely geographic background; no changes to thematic cells."""
import json, sys, hashlib
from pathlib import Path
root = Path(sys.argv[1]).resolve()
sys.path.insert(0,str(root/'rustgis-benchmark/output/deps'))
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import shapely as sh
from pyproj import Transformer

atlas = root/'uls-atlas/output'
meta = json.loads((atlas/'sources.json').read_bytes())
dem = root/'rustgis-relevo-amp/output/satelite-uls/altimetria-30m.tif'
roads = root/'csp-access/output/roads.json'
water = atlas/'raw-water.json'
for f in [dem,roads,water]:
    print(f.name,hashlib.sha256(f.read_bytes()).hexdigest())
im = Image.open(dem)
west,north = im.tag_v2[33922][3:5]
assert im.size==(980,938) and im.tag_v2[33550][:2]==(30,30)
assert (meta['west']-west,north-meta['north'])==(930,5700)
tr=Transformer.from_crs(4326,3763,always_xy=True).transform
ways,rels,nodes=json.loads(water.read_bytes())
def line(i):
    return sh.LineString([tr(*nodes[str(n)]) for n in ways[str(i)][1]])
def river(i):
    parts=rels[str(i)][1]
    outer=sh.line_merge(sh.MultiLineString([line(k) for k,r in parts if r=='outer' and str(k) in ways]))
    assert outer.is_closed or min(outer.coords[0][0],outer.coords[-1][0])>-6000
    polygon=sh.Polygon(outer.coords).buffer(0)
    for k,r in parts:
        if r=='inner' and str(k) in ways and line(k).is_closed:
            polygon=polygon.difference(sh.Polygon(line(k)))
    return polygon
douro=sh.union_all([river(i) for i in [21295642,3688750,3688751]])
coast=sh.line_merge(sh.union_all([line(k) for k,(t,_) in ways.items() if t.get('natural')=='coastline']))
shore=max(sh.get_parts(coast.intersection(sh.box(west, north-28141,-41000,north+1))),key=lambda l:l.length)
coords=list(shore.coords)
if coords[0][1]<coords[-1][1]: coords.reverse()
print('coast',coords[0],coords[-1])
assert coords[0][1]-coords[-1][1]>20000
sea=sh.Polygon(coords+[(west,coords[-1][1]),(west,coords[0][1])]).buffer(0)
y,x=np.indices((1876,1960))
X,Y=west+15*x+7.5,north-15*y-7.5
ocean=sh.contains_xy(sea,X,Y)
stream=sh.contains_xy(douro,X,Y)
z=nd.zoom(nd.gaussian_filter(np.asarray(im),1.1),2,grid_mode=True,mode='nearest')
dy,dx=np.gradient(z/15)
shade=(.74+dx*2.4+dy*2.8)/np.sqrt(1+14*(dx*dx+dy*dy))
shade=128+93*(shade-.74)+2*(z-nd.gaussian_filter(z,7))
# Water uses reserved codes in the road channel.
network=Image.new('L',(1960,1876))
pen=ImageDraw.Draw(network)
nodes,ways=json.loads(roads.read_bytes())
for kind,_,_,ids in ways:
    lon,lat=nodes[str(ids[0])]
    if not (-8.78<lon<-8.24 and 40.89<lat<41.27):continue
    a,b=tr(*zip(*(nodes[str(i)] for i in ids)))
    major=kind.split('_')[0] in ('motorway','primary','trunk','secondary')
    pen.line([((u-west)/15,(north-v)/15) for u,v in zip(a,b)],170 if major else 82,2 if major else 1)
grid=np.stack([np.clip(z/2,0,255),np.clip(shade,20,196),
    np.where(ocean,255-np.minimum(44,nd.distance_transform_edt(ocean)),np.where(stream,201,np.asarray(network)))],axis=-1).astype('uint8')
assert ocean.sum()>50000 and stream.sum()>20000 and (grid[:,:,2]==82).sum()>30000
dest=Path(__file__).resolve().parents[1]/'assets/network-base.png'
Image.fromarray(grid).save(dest,optimize=True)
assert np.array_equal(grid,np.asarray(Image.open(dest)))
print(dest.stat().st_size)
