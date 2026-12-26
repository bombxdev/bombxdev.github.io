"""The name signs of the places, and the buildings behind them.

Takes a plan without `signs` (from osm_to_plan.py, or output/hatyai-plan-v14.json with its ground laid level round the ponds
of the hills by water.py) and writes one with them:
  1. places whose sign or front is drawn after a photograph (src/assets/nameboards.js, `PLACES`): where it stands, the
     right height and outline of the building behind it, its yard or car park
  2. the right Thai names of the places, without doubles
  3. a plain board with the name for every other school, temple, office, hospital, market and mall: a wall beside the
     street before it, clear of streets, houses, water and rails, or a board on the front of its house

    python3 water.py ../../output/hatyai-plan-v14.json level.json
    python3 name_boards.py level.json new-plan.json
    node ../scripts/letters.mjs FONTS ../assets/letters.js new-plan.json      (the letters that the boards need)

The numbers of the buildings are those of the plan made from the OpenStreetMap download of 22 December 2026.
hatyai-sites.json: the outlines of schools, temples, hospitals and offices, and where lanes meet the streets, from the same
download. (c) OpenStreetMap contributors, ODbL. All other names are from the sources given beside them.
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(sys.argv[1]))
SITES = json.load(open(os.path.join(HERE, 'hatyai-sites.json')))
if P.get('signs'): sys.exit('this plan has its signs already')
# ---- how far from the streets a point is, as the town draws them
KERB={'major':0.62,'mid':0.4,'minor':0.24}; TAR={'major':0.5,'mid':0.31,'minor':0.18}
SEG=[]
for i,r in enumerate(P['roads']):
    c=P['roadClass'][i]
    for a,b in zip(r,r[1:]): SEG.append((a[0],a[1],b[0],b[1],KERB[c]/2,TAR[c]/2,i))
CELLS={}
for s in SEG:
    x0,x1=sorted((s[0],s[2])); z0,z1=sorted((s[1],s[3]))
    for i in range(math.floor(x0-1),math.floor(x1+1)+1):
        for j in range(math.floor(z0-1),math.floor(z1+1)+1): CELLS.setdefault((i,j),[]).append(s)
def clearance(x,z,tar=False):
    """how far a point is from the nearest street's outer edge (pavement included); negative on it; and that road"""
    best=(9,None)
    for x0,z0,x1,z1,h,t,i in CELLS.get((math.floor(x),math.floor(z)),()):
        dx,dz=x1-x0,z1-z0; l=dx*dx+dz*dz or 1e-9
        u=max(0,min(1,((x-x0)*dx+(z-z0)*dz)/l)); d=math.hypot(x-x0-dx*u,z-z0-dz*u)-(t if tar else h)
        if d<best[0]: best=(d,i)
    return best

# ---- 1. signs and fronts after photographs
B=P['buildings']
def outline(b):
    p=[[b[2]/100,b[3]/100]]
    for i in range(4,len(b),2): p.append([p[-1][0]+b[i]/100,p[-1][1]+b[i+1]/100])
    return p
def inpoly(x,z,p):
    c=False; j=len(p)-1
    for i in range(len(p)):
        if (p[i][1]>z)!=(p[j][1]>z) and x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0]: c=not c
        j=i
    return c
def side(k,x,z):
    """the side of building k nearest to a point just outside: its middle, the way it faces, its length in metres"""
    p=outline(B[k]); area=sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))
    best=None
    for i in range(len(p)):
        a,c=p[i],p[(i+1)%len(p)]; l=math.hypot(c[0]-a[0],c[1]-a[1])
        if l<1e-6: continue
        t=max(0,min(1,((x-a[0])*(c[0]-a[0])+(z-a[1])*(c[1]-a[1]))/l/l)); d=math.hypot(x-a[0]-(c[0]-a[0])*t,z-a[1]-(c[1]-a[1])*t)
        nx,nz=(c[1]-a[1])/l,-(c[0]-a[0])/l
        if area<0: nx,nz=-nx,-nz
        if best is None or d<best[0]: best=(d,[(a[0]+c[0])/2,(a[1]+c[1])/2],math.atan2(nx,nz),l*1000/24)
    return best[1:]
K=1000/24
def local(at,a,pts):
    """points in metres before a front (x to the right as you face it, z out of it) as places on the board"""
    return [[at[0]+(math.cos(a)*x+math.sin(a)*z)/K,at[1]+(math.cos(a)*z-math.sin(a)*x)/K] for x,z in pts]
def redraw(k,pts):
    q=[[round(x*100),round(z*100)] for x,z in pts]; b=B[k]
    B[k]=[b[0],b[1],*q[0],*[v for p,r in zip(q,q[1:]) for v in (r[0]-p[0],r[1]-p[1])]]
def setback(k,x,z,room=0.5,most=7):
    """moves the side of building k that is nearest to a point so far back that it stands clear of the street before it
    (its ends may stand at another street: they are left out)"""
    m,a,l=side(k,x,z); p=outline(B[k]); nx,nz=math.sin(a),math.cos(a)
    i=min(range(len(p)),key=lambda i:math.hypot((p[i][0]+p[(i+1)%len(p)][0])/2-m[0],(p[i][1]+p[(i+1)%len(p)][1])/2-m[1])); j=(i+1)%len(p)
    gone=0
    while gone<most:
        c=min(clearance(p[i][0]+(p[j][0]-p[i][0])*t/20,p[i][1]+(p[j][1]-p[i][1])*t/20)[0] for t in range(4,17))*K
        if c>=room: break
        d=min(room-c+0.05,most-gone); gone+=d
        for q in (i,j): p[q][0]-=nx*d/K; p[q][1]-=nz*d/K
    redraw(k,p); q=[(p[i][0]+p[j][0])/2+nx*0.01,(p[i][1]+p[j][1])/2+nz*0.01]; print('setback',k,round(gone,1),'m'); return side(k,*q)
def away(k,into):
    """a building that is drawn as something else: only kept for the numbers of the others, out of sight inside another one"""
    p=outline(B[into]); x,z=[sum(q[i] for q in p)/len(p) for i in (0,1)]
    assert inpoly(x,z,p)
    redraw(k,[(x+u,z+v) for u,v in ((-0.02,-0.02),(0.02,-0.02),(0.02,0.02),(-0.02,0.02))]); B[k][0]=10; B[k][1]=1
signs=[]
def sign(kind,at,a,**k): signs.append({'kind':kind,'at':[round(at[0],3),round(at[1],3)],'a':round(a,4),**k})

# ---- สถานีตำรวจภูธรหาดใหญ่: a long flat-roofed white building of four storeys
P['buildingStyles'][17].update(walls=['#f3f3ef'],roofs=['#b9b8b2'],hip=False)
B[31548][1]=150
m,a,l=side(31548,-68.05,30.6)
sign('police',m,a,wide=round(l,1))
def yard(at,a,x0,x1,z0,z1): P['grounds'].append({'kind':'yard','points':[[round(u,3),round(v,3)] for u,v in local(at,a,[(x0,z0),(x1,z0),(x1,z1),(x0,z1)])]})
yard(m,a,-17.5,17.5,0,25.5)
# (the small houses in its yard belong to it: low and white)
B[31544][0]=B[31608][0]=17; B[31544][1]=B[31608][1]=32

# ---- ตลาดกิมหยง: the end of the long market hall on ถนนศุภสารรังสรรค์
B[50432][1]=75
m,a,l=side(50432,-54.97,27.5)
sign('kimyong',m,a,wide=round(l,1))

# ---- ลีการ์เด้นส์ พลาซ่า: the podium is 50 m high, the tower is carved; its porch on ถนนเสน่หานุสรณ์ is open ground
m,a,l=side(199,-50.75,32.33)
D=65.9
B[199][1]=500
redraw(199,local(m,a,[(-l/2,0),(-2.5,0),(-2.5,-6),(8.5,-6),(8.5,0),(l/2,0),(l/2,-D),(-l/2,-D)]))
sign('lee',m,a,wide=round(l,1),deep=D)

# ---- ตลาดสันติสุข, from ถนนนิพัทธ์อุทิศ 2 through to 3
B[47193][0]=13
for x,z in ((-54.4,33.58),(-52.7,33.8)):
    m,a,l=setback(47193,x,z,1.9); sign('santisuk',m,a,wide=round(l,1))

# ---- โอเดียน: windowless, seven storeys, at the corner of ถนนเสน่หานุสรณ์ and ถนนธรรมนูญวิถี
B[3][0]=10; B[3][1]=270
setback(3,-51.4,36.3,1.7); m,a,l=setback(3,-50.4,35.5,1.7); m2,a2,l2=side(3,-51.4,36.2)
sign('odean',m,a,wide=round(l,1),deep=round(l2,1),high=27)

# ---- ไดอาน่า on ถนนศรีภูวนารถ, with an open porch
B[486][0]=10; B[486][1]=260
m,a,l=setback(486,-32.3,52.3,0.6)
p=outline(B[486]); n0,n1=-l/2+4,-l/2+26
i=min(range(len(p)),key=lambda i:math.hypot((p[i][0]+p[(i+1)%len(p)][0])/2-m[0],(p[i][1]+p[(i+1)%len(p)][1])/2-m[1]))
cut=local(m,a,[(n0,0),(n0,-5),(n1,-5),(n1,0)])
if math.hypot(p[i][0]-cut[0][0],p[i][1]-cut[0][1])>math.hypot(p[i][0]-cut[3][0],p[i][1]-cut[3][1]): cut.reverse()
redraw(486,p[:i+1]+cut+p[i+1:])
sign('diana',m,a,wide=round(l,1),deep=60,high=26)
signs[-1]['from']=[round(n0,1),round(n1,1)]

def lot(at,a,x0,x1,z0,z1,first,single=False):
    """a car park before a front: the first row of bays `first` metres from z0 (single: one row only, the lane behind it)"""
    P['grounds'].append({'kind':'lot','first':round(first/K-(0.18 if single else 0),4),'points':[[round(u,3),round(v,3)] for u,v in local(at,a,[(x0,z0),(x1,z0),(x1,z1),(x0,z1)])]})

# ---- the big shops
B[227][0]=10; B[227][1]=120
m,a,l=side(227,-13.3,-3.0); sign('bigc',m,a,wide=round(l,1)); lot(m,a,-l/2,l/2,0,19.4,8,True)
B[841][0]=10; B[841][1]=110
m,a,l=side(841,-61.9,-52.6); sign('bigc2',m,a,wide=round(l,1)); lot(m,a,-l/2,l/2,0,17,8,True)
m,a,l=side(109,5.1,28.4); sign('lotus',m,a,wide=round(l,1),mast=[-6,72]); lot(m,a,-26,l/2,0,63,8); lot(m,a,-l/2,-26,0,22,8,True)

# (what stands in their car parks are kiosks, not houses)
for k in (21910,31462,37223,37224): B[k][0]=10

# ---- the night markets
sign('greenway',[-8.24,55.187],math.pi/2-0.022,wide=10.6)
m,a,l=side(892,-15.4,60.5); sign('asean',m,a,wide=round(l,1))

# ---- temples: the gates stand over their lanes, at the pavement
def edge(p,q):
    """the first point on the way from p to q that is clear of the street"""
    for i in range(401):
        x=p[0]+(q[0]-p[0])*i/400; z=p[1]+(q[1]-p[1])*i/400
        if clearance(x,z)[0]>=0: return [x,z]
def back(at,a,x=0,z=0): return local(at,a,[(x,z)])[0]
a=0.2633; m=edge((-96.07,40.81),(-96.15,40.28)); sign('naigate',back(m,a,0,-1.7),a)
# (the house of the temple school beside the wall of วัดโคกนาว stands back from it)
setback(852,5.95,31.2,5,9)
a=1.2237; m=edge((6.15,31.45),(5.5,31.45)); sign('khoknao',back(m,a,8.3,-0.7),a,right=10)
a=0.217; m=edge((-69.82,26.0),(-69.93,25.5)); sign('samankhun',back(m,a,1.4,-1.1),a,left=0,right=9)
a=0.1465; m=edge((-10.23,51.45),(-10.33,50.6)); sign('khlongrian',back(m,a,0,-1.8),a)
m=edge((-11.70,51.65),(-11.9,50.5)); sign('riangate',back(m,a,0,-1.6),a)
# (red tiles before the hall of the reclining Buddha, concrete on the square of the clock tower)
P['grounds'].append({'kind':'brick','points':[[round(u,3),round(v,3)] for u,v in local([-97.85,38.11],math.radians(108.1),[(-27,10),(27,10),(27,27),(-27,27)])]})
P['grounds'].append({'kind':'yard','points':[[-54.74,15.87],[-53.65,15.87],[-54.16,17.56],[-54.74,17.57]]})
# ---- the park: its wall to the left of the way in, the slab in the fork
a=0.08; sign('parkwall',[35.9,-67.163],a)
sign('parkgate',[36.42,-66.4],-math.pi/2)
# ---- the clock tower stands in its bed on the square, four open pavilions round it
for l in P['landmarks']:
    if l['kind']=='clocktower': l.update(at=[-54.09,16.62],yaw=73.0,scale=0.024)
    if l['kind']=='fountain': l.update(at=[-51.17,10.71],scale=0.024)
for k in (149,150,151,152):
    q=outline(B[k]); n=len(q); cx=sum(p[0] for p in q)/n; cz=sum(p[1] for p in q)/n
    e=max(range(n),key=lambda i:math.dist(q[i],q[(i+1)%n])); u=q[e]; v=q[(e+1)%n]; l=math.dist(u,v)*K
    area=abs(sum(q[i][0]*q[(i+1)%n][1]-q[(i+1)%n][0]*q[i][1] for i in range(n)))/2*K*K
    sign('sala',[cx,cz],-math.atan2(v[1]-u[1],v[0]-u[0]),wide=round(l,1),deep=round(area/l,1),y=0)
    B[k][0]=10; B[k][1]=3

# ---- โรงพยาบาลหาดใหญ่
sign('hospital',[-62.40,3.79],-1.44)
B[596][1]=330
m,a,l=side(596,-62.6,2.8); sign('wards',m,a,wide=round(l,1),high=33)
# ---- สถานีขนส่ง, beside the way in from the west
a=-0.4547; m=edge((-24.97,63.24),(-24.75,62.75)); sign('busterminal',back(m,a,12.6,-1.5),a)
# ---- โรงเรียนแสงทองวิทยา: the end of the long building at the street
m,a,l=side(50633,-42.8,35.6); sign('saengthong',m,a,wide=round(l,1))
# ---- โรงเรียนหาดใหญ่วิทยาลัย
B[1777][1]=138
m,a,l=side(1777,-39.8,3.9); sign('yowo',m,a,wide=round(l,1))
a=0.4068; m=edge((-39.2,4.8),(-39.5,4.1)); sign('yowowall',back(m,a,0,-1.5),a)
# ---- โรงพยาบาลสงขลานครินทร์: the low front, and the tower over it
B[225][0]=7; B[225][1]=170
m,a,l=side(225,7.7,29.8); B.append([7,540,0,0]); redraw(len(B)-1,local(m,a,[(-22,-7),(14,-7),(14,-25),(-22,-25)])); B[1074][0]=9; B[1074][1]=32
sign('psuhospital',m,a,wide=round(l,1),high=54)
# ---- เทศบาลนครหาดใหญ่
for k in (177,178,179): B[k][0]=10
B[179][1]=205; B[178][1]=170; B[177][1]=170
m,a,l=side(179,-46.6,7.4); sign('cityhall',m,a,wide=round(l,1),high=20.5)
# (its yard down to the pavement; the wing beside it is in the same colours; the map has a roofed gate over the way in: the name
# goes there, its real board is not known)
B[186][0]=10
def reach(x):
    deep=0
    while clearance(*local(m,a,[(x,deep+0.5)])[0],True)[0]>0.03 and deep<60: deep+=0.5
    return deep+4
# (all of it paved up to the pavement, and the lane through the gate with it)
xs=[-21.5+(l/2+43.5)*k/8 for k in range(9)]
ring=[(-l/2,0),(l/2+22,0)]+[(x,reach(x)) for x in xs[::-1]]+[(-21.5,25),(-l/2,20)]
P['grounds'].append({'kind':'yard','points':[[round(u,3),round(v,3)] for u,v in local(m,a,ring)]}); print('city hall yard',[round(q[1],1) for q in ring])
p=outline(B[185]); m,a,l=side(185,-46.95,8.1); c=[sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)]
away(185,179)
sign('gateway',c,a,text=['เทศบาลนครหาดใหญ่'],wide=round(l,1),deep=5,tall=4.1,edge=0x2d2b2e,tiles=0x5d6a70,lanes=[-round(l/2-0.7,1),round(l/2-0.7,1)])

# ---- สนามกีฬาจิระนคร: pitch and stands as on the map (OSM ways 621728933, 621728934), a track of 400 m between them
c=[-49.449,-5.962]; a=-1.4563
INNER=[(94.5,-13.9),(96.3,3.1),(96.6,10.7),(95.1,18.0),(88.1,32.4),(79.2,42.9),(71.4,48.3),(63.1,52.1),(51.1,55.7),(26.8,56.6)],[(-26.7,56.7),(-47.3,56.3),(-58.2,53.0),(-69.0,47.7),(-81.2,37.2),(-91.1,22.8),(-94.8,3.4),(-91.4,-15.1)]
OUTER=[(102.4,-17.0),(103.6,-6.1),(104.1,2.9),(101.4,21.4),(95.4,36.5),(86.0,46.8),(76.1,53.7),(67.8,59.0),(56.0,62.0),(26.8,63.5)],[(-26.7,63.2),(-37.7,63.6),(-50.6,62.5),(-72.2,54.6),(-84.7,43.6),(-96.7,25.4),(-101.3,4.4),(-98.3,-18.0)]
def along(p,n):
    d=[0]
    for u,v in zip(p,p[1:]): d.append(d[-1]+math.dist(u,v))
    out=[]
    for i in range(n+1):
        t=d[-1]*i/n; j=max(k for k in range(len(p)-1) if d[k]<=t+1e-9); f=(t-d[j])/(d[j+1]-d[j])
        out.append((p[j][0]+(p[j+1][0]-p[j][0])*f,p[j][1]+(p[j+1][1]-p[j][1])*f))
    return out
strips=[[[round(-i[0],1),round(-i[1],1),round(-o[0],1),round(-o[1],1)] for i,o in zip(along(p,16),along(q,16))] for p,q in zip(INNER,OUTER)]
sign('stadium',c,a,strips=strips)
oval=lambda r:[[round(u,3),round(v,3)] for u,v in local(c,a,[(t*42.2+r*math.cos(w),r*math.sin(w)) for t,q in ((1,-90),(-1,90)) for w in [math.radians(q+180*i/20) for i in range(21)]])]
for g in P['grounds']:
    if g['kind']=='pitch' and math.dist(c,[sum(p[i] for p in g['points'])/len(g['points']) for i in (0,1)])<0.3: g['points']=oval(36.5)
P['grounds'].insert(0,{'kind':'track','points':oval(46.3)})
for l in P['landmarks']:
    if l['kind']=='stadium': l.update(at=c,yaw=round(math.degrees(a),2),scale=0.024)

# ---- 2. the names of the places
# where a name comes from: OSM (name, name:th), Overture Maps, or the well-known Thai name of the same thing
NAME={
 'Tourist Police':'สถานีตำรวจท่องเที่ยวหาดใหญ่',                 # Overture: Hat Yai Tourist Police Station
 'POLICE':'ตำรวจตรวจคนเข้าเมือง หาดใหญ่',                        # OSM name of the same node
 'Thailand Post':'เคาน์เตอร์ไปรษณีย์ มหาวิทยาลัยสงขลานครินทร์',      # Overture
 'ไปรษณีย์ รัถการ':'ไปรษณีย์รัถการ',
 'โรงเรียน นะ สุวรรณวงศ์':'โรงเรียนอนุบาลสุวรรณวงศ์',               # OSM name
 'เทศบาล 3 (โศภณพิทยาคุณานุสรณ์)':'โรงเรียนเทศบาล 3 (โศภณพิทยาคุณานุสรณ์)',
 'ภาควิชาวิศวกรรมเหมืองแร่และว้สดุ':'ภาควิชาวิศวกรรมเหมืองแร่และวัสดุ',
 'คณะอุตาหกรรมเกษตร':'คณะอุตสาหกรรมเกษตร',
 'Thidanukhro School':'โรงเรียนธิดานุเคราะห์',
 'Faculty of Thai Traditional Medicine':'คณะการแพทย์แผนไทย',
 'Guanyin temple':'ศาลเจ้าแม่กวนอิมซานเซิ่งกาง',                  # Overture, 15 m away
 'Shwedagon Replica Pagoda':'เจดีย์ชเวดากองจำลอง',
 'วัดมงคลเทพาราม(ปากน้ำ)':'วัดมงคลเทพาราม (ปากน้ำ)',
 'Masjid Sahe Pakistan':'มัสยิดปากีสถาน',
 'The V-Sage clinic Hatyai เดอะวีสาจคลินิกหาดใหญ่':'เดอะวีสาจคลินิกหาดใหญ่',
 'Night Market':'ตลาดกลางคืน',
 'Chue Chang Food Hawkers':'ตลาดโต้รุ่งฉื่อฉาง',                 # Overture
 'market (3 days per week)':'ตลาดนัด',
 'Thaweesap Fruit market':'ตลาดผลไม้ทวีทรัพย์',
 'ตลาดนัดอาเชี่ยนไนซ์บาซาร์ หาดใหญ่':'อาเซียน ไนท์ บาซาร์',
 'Nora Plaza':'โนราพลาซ่า',
 'Big C':'บิ๊กซี',
 'Santisuk Market':'ตลาดสันติสุข',
 'K&K Pornattapol':'เคแอนด์เค ซุปเปอร์สโตร์',
 'ห้างสรรพสินค้าโอเดียนช้อปปิ้งมอล':'โอเดียน ช้อปปิ้งมอลล์',
 'ห้างสรรพสินค้าโรบินสัน หาดใหญ่':'โรบินสัน หาดใหญ่',
 'Juldis Hadyai Plaza':'จุลดิศ หาดใหญ่ พลาซ่า',
 'Siam Nakarin':'สยามนครินทร์',
 'พลาซ่า ช๊อปปิ๊งเซ็นเตอร์':'หาดใหญ่พลาซ่า ช้อปปิ้งเซ็นเตอร์',
 'ไดอาน่า หาดใหญ่ ช็อปปิ้ง คอมเพล็กซ์':'ไดอาน่า คอมเพล็กซ์ หาดใหญ่',
 'Hatyai -Songkhla Public bus':'ท่ารถหาดใหญ่–สงขลา',
}
# doubles of a landmark or of another place, things of another kind, and one whose name nobody can tell
DROP={('Hat Yai Police Station',None),('Development Dep.',None),('Townhall Hat Yai',None),('ส่งพัสดุทั่วไป แช่เย็น/แช่แข็ง - ก.พาณิชย์ หาดใหญ่',None),
 ('Aptech',None),('tipwadee',None),('โรงเรียน หาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา',None),('Tessaban 1 (Engsiangsamakhi) School',None),
 ('Tipwadee Clinic หมอบุ๋ย สาขาหาดใหญ่ เสริมจมูก ตาสองชั้น ปรับรูปหน้า',None),('Chuechang Food Court',None),('NR Marketplace',None),
 ('เซเว่น',None),('Thai li, food',None),('Lee Gardens Plaza',None),('โรงเรียน มอ.วิทยานุสรณ์',(43.7,44.9)),
 ('Hatyai Plaza Market',(-55.8,16.7)),('ปั๊มน้ำมัน ป.ต.ท.',None),('ปั้มน้ำมันเชลล์',None),('ปั๊มน้ำมัน',(-80.2,45.7))}
# (the market of that name, not the mall)
NAME['Hatyai Plaza Market']='ตลาดหาดใหญ่พลาซ่า'
KIND={'ศาลเจ้าแม่ทับทิม':'shrine','Guanyin temple':'shrine','โรงเจช้งเซียงตึ้ง':'shrine','โรงเรียน นะ สุวรรณวงศ์':'school'}
seen=set(); keep=[]
for p in P['places']:
    n=p['name']
    hit=[d for d in DROP if d[0]==n and (d[1] is None or math.dist(d[1],p['at'])<0.3)]
    if hit: seen.add(hit[0]); continue
    if n in NAME: seen.add(n); p['name']=NAME[n]
    if n in KIND: seen.add(n); p['cat']=KIND[n]
    keep.append(p)
print('places',len(P['places']),'->',len(keep),'| not found:',[d for d in DROP if d not in seen],[n for n in [*NAME,*KIND] if n not in seen])
P['places']=keep
for s in P['starts']:
    if s.get('of') in NAME: s['of']=NAME[s['of']]

# ---- 3. a plain board for each place that has none yet
HAVE={'วัดคลองเรียน','วัดโคกนาว','วัดโคกสมานคุณ','โรงเรียนหาดใหญ่วิทยาลัย','โรงพยาบาลสงขลานครินทร์','ตลาดกรีนเวย์ ไนท์มาร์เก็ต','อาเซียน ไนท์ บาซาร์',
 'บิ๊กซี','โลตัส','โอเดียน ช้อปปิ้งมอลล์','ตลาดสันติสุข','ไดอาน่า คอมเพล็กซ์ หาดใหญ่','โรงเรียนเทศบาล 5 (วัดหาดใหญ่)','เทศบาลนครหาดใหญ่'}
SMALL={'ชัชปวิตร','เดอะวีสาจคลินิกหาดใหญ่','ทีวายพี คลินิก','ท็อปส์','ตลาดกลางคืน'} # (shops among shops: the boards of the shops have them)
def segdist(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]; l=dx*dx+dz*dz or 1e-12
    t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l)); return math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
def cross(a,b,c,d):
    o=lambda p,q,r:(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    return o(a,b,c)*o(a,b,d)<0 and o(c,d,a)*o(c,d,b)<0
# the houses by cells of one unit
OUT=[outline(b) for b in B]; HOUSE={}
for k,p in enumerate(OUT):
    x0,x1=min(q[0] for q in p),max(q[0] for q in p); z0,z1=min(q[1] for q in p),max(q[1] for q in p)
    for i in range(math.floor(x0),math.floor(x1)+1):
        for j in range(math.floor(z0),math.floor(z1)+1): HOUSE.setdefault((i,j),[]).append(k)
def house(x,z):
    for k in HOUSE.get((math.floor(x),math.floor(z)),()):
        if inpoly(x,z,OUT[k]): return k
    return None
def houseNear(x,z,r):
    best=None
    for i in range(math.floor(x-r),math.floor(x+r)+1):
        for j in range(math.floor(z-r),math.floor(z+r)+1):
            for k in HOUSE.get((i,j),()):
                p=OUT[k]; d=0 if inpoly(x,z,p) else min(segdist(x,z,p[q],p[(q+1)%len(p)]) for q in range(len(p)))
                if d<r and (best is None or d<best[0]): best=(d,k)
    return best
WATER=[(a,b,w/2) for r,w in zip(P['rivers'],P['riverWidths']) for a,b in zip(r,r[1:])]
POOLS=[w['points'] if isinstance(w,dict) else w for w in P['waterAreas']]
RAIL=[(a,b) for r in P['rails'] for a,b in zip(r,r[1:])]
def wet(x,z): return any(abs(a[0]-x)<4 and abs(a[1]-z)<4 and segdist(x,z,a,b)<w+0.05 for a,b,w in WATER) or any(inpoly(x,z,p) for p in POOLS)
def track(x,z): return any(abs(a[0]-x)<4 and abs(a[1]-z)<4 and segdist(x,z,a,b)<0.1 for a,b in RAIL)
# what the map says a place covers (schools, temples, hospitals): its outline
AREAS=[(a['name'],{'amenity':a['amenity']},a['points']) for a in SITES['areas']]
def area(p): return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2
# the ways into it: where service lanes meet the streets
GATES=[q for q in SITES['gates'] if clearance(*q)[0]<0.03]
taken=[]
for s in signs:
    w=(s.get('wide') or 14)/2+2
    taken+=[local(s['at'],s['a'],[(x,z) for x in (-w,-w/2,0,w/2,w) for z in (-2,0,4,9)])]
taken=[q for l in taken for q in l]
def fits(at,a,w,front=1.5,back=0.7):
    n=max(4,round(w/1.2))
    pts=local(at,a,[(-w/2-0.5+(w+1)*i/n,-back+(front+back)*j/3) for i in range(n+1) for j in range(4)])
    for x,z in pts:
        if clearance(x,z)[0]<0.0004 or house(x,z) is not None: return False
    if any(wet(x,z) or track(x,z) for x,z in pts[::3]): return False
    # (a house's corner inside it)
    x,z=at; hw=w/2+0.5
    for i in range(math.floor(x-0.5),math.floor(x+0.5)+1):
        for j in range(math.floor(z-0.5),math.floor(z+0.5)+1):
            for k in HOUSE.get((i,j),()):
                for px,pz in OUT[k]:
                    u=((px-x)*math.cos(a)-(pz-z)*math.sin(a))*K; v=((px-x)*math.sin(a)+(pz-z)*math.cos(a))*K
                    if abs(u)<hw and -back<v<front: return False
    return min((math.dist(p,q) for p in pts[::5] for q in taken),default=9)>0.12
def spots(anchor,site,w,reach):
    """places for a wall along the streets round an anchor, the cheapest first"""
    out=[]; ax,az=anchor
    ring=site or [anchor]
    x0,x1=min(p[0] for p in ring)-reach,max(p[0] for p in ring)+reach; z0,z1=min(p[1] for p in ring)-reach,max(p[1] for p in ring)+reach
    gates=[g for g in GATES if x0<g[0]<x1 and z0<g[1]<z1]
    for sx,sz,ex,ez,h,t,i in SEG:
        if max(sx,ex)<x0 or min(sx,ex)>x1 or max(sz,ez)<z0 or min(sz,ez)>z1: continue
        l=math.hypot(ex-sx,ez-sz)
        if l<1e-6: continue
        dx,dz=(ex-sx)/l,(ez-sz)/l; n=max(1,round(l/0.06))
        for q in range(n+1):
            c=(sx+dx*l*q/n,sz+dz*l*q/n)
            for s in (-1,1):
                nx,nz=-dz*s,dx*s # from the street to the wall
                d=h+1.6/K; at=(c[0]+nx*d,c[1]+nz*d)
                if site: far=0 if inpoly(*at,site) else min(segdist(*at,site[k],site[(k+1)%len(site)]) for k in range(len(site)))
                else: far=math.dist(at,anchor)
                if far>reach: continue
                cost=far*(1.6 if site else 1)+0.12*math.dist(at,anchor)
                g=min((abs(math.dist(at,g)-(w/2+3.5)/K) for g in gates),default=1)
                cost+=min(g,0.6)*0.9
                if P['roadClass'][i]=='minor': cost+=0.12
                out.append((cost,at,math.atan2(-nx,-nz),i))
    out.sort(key=lambda q:q[0]); return out
def crossed(at,anchor,own):
    return sum(1 for s in SEG if s[6]!=own and min(s[0],s[2])<max(at[0],anchor[0]) and max(s[0],s[2])>min(at[0],anchor[0]) and min(s[1],s[3])<max(at[1],anchor[1]) and max(s[1],s[3])>min(at[1],anchor[1]) and cross(at,anchor,(s[0],s[1]),(s[2],s[3])))
def wallFor(name,anchor,w,reach=1.6):
    sites=[p for n,t,p in AREAS if inpoly(*anchor,p) and area(p)<150 and (t.get('amenity')!='university')]
    site=min(sites,key=area) if sites else None
    best=None
    for cost,at,a,i in spots(anchor,site,w,0.25 if site else reach)[:4000]:
        if best and cost>best[0]: break
        c=cost+0.9*crossed(at,anchor,i)
        # (not right before a shop's door)
        if any(house(*q) is not None for q in local(at,a,[(x,z) for x in (-w/3,0,w/3) for z in (-1.6,-3)])): c+=0.5
        if best and c>=best[0]: continue
        if fits(at,a,w): best=(c,at,a,i)
    return best,bool(site)
def frontFor(anchor,reach=0.7):
    """the side of the house of a place that faces the nearest street"""
    n=houseNear(*anchor,reach)
    if not n: return None
    k=n[1]; p=OUT[k]; best=None; ar=sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))
    for i in range(len(p)):
        a,c=p[i],p[(i+1)%len(p)]; l=math.dist(a,c)
        if l*K<4: continue
        m=((a[0]+c[0])/2,(a[1]+c[1])/2); nx,nz=(c[1]-a[1])/l,-(c[0]-a[0])/l
        if ar<0: nx,nz=-nx,-nz
        free=0
        while free<1 and house(m[0]+nx*(free+0.03),m[1]+nz*(free+0.03)) is None and clearance(m[0]+nx*(free+0.03),m[1]+nz*(free+0.03))[0]>0: free+=0.03
        blocked=house(m[0]+nx*(free+0.03),m[1]+nz*(free+0.03)) is not None
        cost=free+(1.5 if blocked or free>=1 else 0)-min(l,0.5)*0.25+0.2*math.dist(m,anchor)
        if best is None or cost<best[0]: best=(cost,m,math.atan2(nx,nz),l*K,k)
    return best
# ---- which look: kind of board, and the lines on it
UNI='มหาวิทยาลัยสงขลานครินทร์'
def lines(p):
    n,c=p['name'],p['cat']
    if c=='school':
        if n.startswith(('คณะ','ภาควิชา','อาคาร','สโมสร','สำนัก','สถานวิจัย','ศูนย์ประสาน')): return 'faculty',[n,UNI]
        if '(' in n: a,b=n.split('(',1); return 'school',[a.strip(),'('+b]
        return 'school',[n]
    if c=='temple': return 'wat',[n]
    if c=='mosque': return 'masjid',[n]
    if c=='shrine': return 'shrine',[n]
    if c=='hospital': return 'clinic',[n]
    if c=='market': return 'arch',[n]
    if c=='gov':
        if 'ไปรษณีย์' in n: return 'post',[n]
        if 'ตำรวจ' in n: return 'station',[n]
        if 'ดับเพลิง' in n: return 'fire',[n]
        return 'office',[n]
    if c=='landmark': return 'office',[n]
    return 'mall',[n]
WIDE={'faculty':6,'school':7.6,'wat':5.6,'masjid':5.2,'shrine':4.6,'clinic':6,'arch':8,'post':4.6,'station':5.4,'fire':5.4,'office':6.4,'mall':6}
LONG={'ศูนย์ประสานความร่วมมือ (ภาคใต้) เพื่อการพัฒนาศักยภาพอุตสาหกรรมอาหาร และอาหารไทยสู่โลก':['ศูนย์ประสานความร่วมมือ (ภาคใต้)','เพื่อการพัฒนาศักยภาพอุตสาหกรรมอาหาร','และอาหารไทยสู่โลก'],
 'สถานวิจัยและพัฒนาพลังงานทดแทนจากน้ำมันปาล์มและพืชน้ำมัน':['สถานวิจัยและพัฒนาพลังงานทดแทน','จากน้ำมันปาล์มและพืชน้ำมัน'],
 'สำนักงานหอพักนักศึกษามหาวิทยาลัยสงขลานครินทร์':['สำนักงานหอพักนักศึกษา',UNI],
 'เคาน์เตอร์ไปรษณีย์ มหาวิทยาลัยสงขลานครินทร์':['เคาน์เตอร์ไปรษณีย์',UNI],
 'พิพิธภัณฑสถานธรรมชาติวิทยา ๕๐ พรรษา สยามบรมราชกุมารี':['พิพิธภัณฑสถานธรรมชาติวิทยา','๕๐ พรรษา สยามบรมราชกุมารี'],
 'สถานีวิทยุโทรทัศน์กองทัพบก ช่อง 5':['สถานีวิทยุโทรทัศน์กองทัพบก','ช่อง 5'],
 'โรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา':['โรงเรียนหาดใหญ่วิทยาลัย','สมบูรณ์กุลกันยา'],
 'การประปาส่วนภูมิภาค หาดใหญ่':['การประปาส่วนภูมิภาค','สาขาหาดใหญ่'],
 'ตำรวจตรวจคนเข้าเมือง หาดใหญ่':['ตำรวจตรวจคนเข้าเมือง','หาดใหญ่'],
 'พระโพธิสัตว์กวนอิมนครหาดใหญ่':['พระโพธิสัตว์กวนอิม','นครหาดใหญ่'],
 'มูลนิธิมิตรภาพสามัคคี ท่งเซียเซี่ยงตึ้ง หาดใหญ่':['มูลนิธิมิตรภาพสามัคคี','ท่งเซียเซี่ยงตึ้ง หาดใหญ่'],
 'หาดใหญ่พลาซ่า ช้อปปิ้งเซ็นเตอร์':['หาดใหญ่พลาซ่า','ช้อปปิ้งเซ็นเตอร์'],
 'วิทยาลัยเทคโนโลยีช่างกลภาคใต้':['วิทยาลัยเทคโนโลยี','ช่างกลภาคใต้']}
# (จุลดิศ is a department store on the map, not a factory)
B[66][0]=10; B[66][1]=120
report=[]
todo=[p for p in P['places'] if p['cat'] in ('gov','school','temple','mosque','shrine','hospital','market','mall','transit','landmark') and p['name'] not in HAVE and p['name'] not in SMALL and p['name']!=UNI]
for p in todo:
    kind,text=lines(p); text=LONG.get(p['name'],text); w=WIDE[kind]
    f=frontFor(p['at']) if p['name'] not in ('เจดีย์ชเวดากองจำลอง',) else None
    front=f[0] if f and f[3]>=4 else 9
    # (a board on a house only if the house looks like the place)
    if kind=='wat' and front<9 and B[f[4]][0]!=4: front=9
    best=None
    if kind!='mall':
        best,site=wallFor(p['name'],p['at'],w,1.2 if kind=='faculty' else 1.0)
        if not best or best[0]>(1.6 if site else 1.15):
            # (nothing close by: further off, if its house has no good front either)
            best=None
            if front>1.05: best,site=wallFor(p['name'],p['at'],w,2.4)
    if best:
        sign(kind,best[1],best[2],text=text); taken+=local(best[1],best[2],[(x,z) for x in (-w/2,0,w/2) for z in (0,)])
        report.append((kind,p['name'],'wall',round(best[0],2),'%.0f m'%(math.dist(best[1],p['at'])*K),'site' if site else ''))
    elif front<9:
        sign(kind,f[1],f[2],text=text,on=round(f[3],1),high=round(B[f[4]][1]/10,1)); taken+=local(f[1],f[2],[(0,0)])
        report.append((kind,p['name'],'front',round(f[0],2),'%.0f m wide, %.1f high, style %d'%(f[3],B[f[4]][1]/10,B[f[4]][0])))
    else: report.append((kind,p['name'],'NONE'))
# ---- the way into the university: the map has a roof across both roadways (OSM way 1466835923)
away(45544,225)
sign('gateway',[13.49,25.27],-math.pi/2,text=[UNI],wide=27,deep=11,tall=6,edge=0x24508f,tiles=0x3f6fa8,lanes=[-12.9,0,12.9])
for r in report: print(*r)

P['signs']=signs
json.dump(P,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
print(len(signs),'signs,',len(report),'of them plain boards')
