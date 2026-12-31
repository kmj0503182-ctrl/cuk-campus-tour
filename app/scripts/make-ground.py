# 바닥 그림(campus-ground.webp)을 만드는 스크립트. 쓰는 법: python make-ground.py <작업 폴더>
# 작업 폴더에 둘 것: ground-old.webp(커밋 b50a41d의 바닥 그림), map/g-1.png(학교 지도 PDF를 가로 4038px로 뽑은 그림),
# solids.json(투어 장면의 solids, 건물 바닥 모양). 필요한 것: pillow, numpy, scipy
import json,sys,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
S=sys.argv[1]
old=np.array(Image.open(S+'/ground-old.webp').convert('RGB')).astype(int)
H,W=old.shape[:2]
g=Image.open(S+'/map/g-1.png').convert('RGB');K=g.width/1755
ox,oy=(760-71.58*5.30885)*K,(520-94.18*5.30885)*K
pdf=np.array(g.transform((W,H),Image.AFFINE,(1,0,ox,0,1,oy),Image.BILINEAR)).astype(int)
def px(x,z): return ((x+71.58)/167.65*W,(z+94.18)/182.33*H)
def poly(ps,s=1):
    im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([(a*s,b*s) for a,b in ps],fill=255);return np.array(im)>0
def near(a,c,t): return np.abs(a-np.array(c)).max(axis=2)<t
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1];return x*x+y*y<=r*r
def close(m,r): 
    p=np.pad(m,r+2,mode='edge');return (nd.distance_transform_edt(nd.distance_transform_edt(~p)<=r)>r)[r+2:-r-2,r+2:-r-2]
def opn(m,r): return ~close(~m,r)
def drop(m,n):
    l,k=nd.label(m);c=np.bincount(l.ravel());c[0]=0;return (c>=n)[l]
def smooth(m,s=3): return nd.gaussian_filter(m.astype(float),s)>.5
# 캠퍼스 안쪽
F=2048/1848
camp=poly([(310,1755),(357,1792),(1215,1245),(1597,1010),(1600,745),(1848,566),(1848,325),(1800,310),(1720,290),(1590,290),(1552,290),(1550,107),(1180,110),(970,185),(668,62),(684,560),(640,592),(430,520),(320,520),(150,915),(80,890),(0,880),(0,1250),(75,1295),(5,1555),(235,1580),(242,1722)],F)
# 급경사로
yo=(old[...,0]>215)&(old[...,1]>165)&(old[...,1]<235)&(old[...,2]<125)
yp=(pdf[...,0]>235)&(pdf[...,1]>225)&(pdf[...,2]<170)&(pdf[...,2]>60)
new=poly([px(-10.6,-9.6),px(-8,-9.6),px(-6.4,-3),px(-6.7,3),px(-9.4,3),px(-10.8,-4)])
yellow=close(drop((yo|(yp&camp)),400),7)
yellow=smooth(yellow,2)&~new   # 새 급경사로는 3D 길(YARD_PATH)이 맡아요
# 길: 학교 지도의 흰 곳. 글자와 주차선은 메워요
white=(pdf.min(axis=2)>246)&camp
road=close(white|(yellow&camp),9)&camp
road=opn(road,4);road=drop(road,1500)
for a,b,c,d in [(-13.2,8.9,-8,14.2)]: # 믿음의길: 마리아관 다리 밑
    x0,y0=px(a,b);x1,y1=px(c,d);road[int(y0):int(y1),int(x0):int(x1)]=True
road=smooth(road,3)&~yellow
# 건물 둘레 보도(크림색)
im=Image.new('L',(W,H));dr=ImageDraw.Draw(im)
for q in json.load(open(S+'/solids.json')):
    if len(q)>2: dr.polygon([px(*p) for p in q],fill=255)
bd=nd.distance_transform_edt(np.array(im)==0)
apron=smooth((bd<1.35*W/167.65)&camp,3)
# 바깥
gray=near(old,(185,181,171),11)&~camp; res=near(old,(205,202,188),12)&~camp
gray=smooth(close(gray,3),1.5); res=smooth(close(res|gray,4),2)&~gray&~camp
# 운동장·코트·성모동산은 그대로
hill=near(old,(110,162,104),12)&poly([(735,990),(1090,990),(1090,1245),(735,1245)],F)
hill=smooth(close(hill,5),3)
fieldP=poly([(1160,981),(1475,771),(1603,966),(1291,1177)],F)
court=poly([(1595,298),(1720,298),(1745,330),(1812,335),(1848,360),(1848,555),(1825,553),(1745,500),(1712,432),(1595,415)],F)&(near(old,(196,122,82),30)|near(old,(110,162,104),14)|(near(old,(250,248,242),30)))
C=dict(lawn=(163,206,139),road=(185,181,171),apron=(226,222,210),res=(205,202,188),yellow=(248,208,52),hill=(110,162,104))
out=np.zeros((H,W,3))+C['lawn']
def lay(m,c,s=.8):
    a=nd.gaussian_filter(m.astype(float),s)[...,None];out[:]=out*(1-a)+np.array(c)*a
lay(res,C['res']);lay(gray,C['road']);lay(apron,C['apron']);lay(hill,C['hill']);lay(road,C['road']);
a=fieldP[...,None];out[:]=np.where(a,old,out)
cm=court&poly([(1595,298),(1720,298),(1745,330),(1812,335),(1848,360),(1848,555),(1825,553),(1745,500),(1712,432),(1595,415)],F)
o2=old.copy()
for q in [[(1612,316),(1666,316),(1666,418),(1612,418)],[(1735,425),(1805,368),(1838,400),(1770,465)]]: # 코트 안에 남은 글자 자국
    r=poly(q,F)&near(old,(250,248,242),22); r=nd.binary_dilation(opn(r,3),disk(5)); o2[r]=(196,122,82)
dk=near(o2,(196,122,82),40)|near(o2,(110,162,104),16)
cm=close(dk&camp&poly([(1595,290),(1848,290),(1848,560),(1700,520),(1595,440)],F),4)
out[:]=np.where(cm[...,None],o2,out)
lay(yellow,C['yellow'],.6)
res_im=Image.fromarray(out.round().clip(0,255).astype('uint8'));res_im.save(S+'/ground-new.png')
res_im.save(S+'/ground-new.webp',quality=86,method=6)
print('노랑 px',yo.sum(),yellow.sum(),'빠진',(yo&~yellow).sum(),'더한',(yellow&~yo).sum())
