import json
from pathlib import Path
R=[]
def add(o,p,n=1,desc=''):
    R.append(dict(id=len(R)+1,out=o,count=n,pattern=p,note=desc))
def row(*a):return [list(a)]
for wood,plank in [(5,22),(15,23)]:
    add(plank,[[wood]],4);add(49,[[plank],[plank]],4);add(30,[[plank,plank],[plank,plank]])
    add(28,[[plank,plank],[plank,plank],[plank,plank]],3)
    add(27,[[49,0,49],[49,plank,49],[49,0,49]],4)
    add(77 if plank==22 else 78,[[plank,49,plank]],3)
    add(32,[[38,38,38],[plank,plank,plank]])
    add(34,[[49],[plank]])
    add(66,[[21,21],[plank,0]],2)
for r,m in enumerate([22,3,51,52,53,54]):
    base=80+7*r
    add(base,[[m,m,m],[0,49,0],[0,49,0]])
    add(base+1,[[m,m],[m,49],[0,49]])
    add(base+2,[[m],[49],[49]])
    add(base+3,[[m],[m],[49]])
    add(base+4,[[m,m,m],[m,0,m]])
    add(base+5,[[m,0,m],[m,m,m],[m,m,m]])
    add(base+6,[[m,0,m],[m,0,m]])
for o,m,n in [(24,3,4),(25,4,4),(26,18,4),(42,69,4),(43,24,4),(44,26,4),(45,44,4),(46,51,4),(47,53,4),(48,54,4),(74,51,1),(75,52,1),(76,50,1),(37,25,4),(38,55,2),(39,71,2),(40,72,2),(41,73,2)]:
    if o in (74,75,76):add(o,[[m,m,m],[m,m,m],[m,m,m]],n);add(m,[[o]],9)
    else:add(o,[[m,m],[m,m]],n)
add(31,[[3,3,3],[3,0,3],[3,3,3]])
add(29,[[50],[49]],4);add(29,[[60],[49]],4)
add(33,[[51,51,51]],6);add(35,[[33,37,33],[37,60,37],[33,37,33]],2)
add(63,[[51,0,51],[0,51,0]]);add(63,[[52,0,52],[0,52,0]])
add(69,[[3]],2);add(69,[[18]],2);add(70,[[20]],2);add(71,[[21]],2);add(72,[[53]],2);add(73,[[54]],2)
add(38,[[59,59],[59,59]],3)
for o,d in [(39,71),(40,72),(41,73)]:add(o,[[38,d]],2)
add(66,[[21,55],[21,55]],2);add(66,[[21,21,21]],2)
add(57,[[56],[50]],2);add(67,[[54,60,54],[51,61,51],[54,60,54]])
add(79,[[44,45,44],[45,61,45],[44,45,44]])
add(22,[[77]],1);add(23,[[78]],1);add(55,[[6]],2);add(55,[[16]],2)
add(42,[[24,24,24]],4);add(43,[[18,18,18]],3);add(44,[[45]],2);add(25,[[37,37]],2)
# Reject ambiguous shapes (mirror-equivalent shapes not used by matching).
seen={};out=[]
for r in R:
 p=r['pattern'];k=min(str(p),str([v[::-1] for v in p]))
 if k in seen:
  print('skip duplicate',r,seen[k]);continue
 seen[k]=r;out.append(r)
for i,r in enumerate(out):r['id']=i+1
Path('src/data/recipes.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('recipes',len(out))
