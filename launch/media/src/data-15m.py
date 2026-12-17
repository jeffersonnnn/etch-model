# Makes motion/data07.js from the mainnet press file of nickypro/tinyllama-15M. Needs hf/tl15.etch, hf/model.safetensors and hf/tokenizer.json next to this file. Then: python data-15m.py 764,579,1899,1307,1940,1644,1139,1287 209,22,91,99,81,122 -7 560
import sys,json,re; from pathlib import Path
R=Path('/Users/jefferson/dev/december/etch-model'); sys.path.insert(0,str(R/'packages/press')); import numpy as np, struct
from etchpress import fmt,coder
S=Path(__file__).parent; raw=(S/'hf/tl15.etch').read_bytes(); seen=[]; orig=coder.Decoder.tensor
def spy(self,r,c,k): s=orig(self,r,c,k); seen.append(s.copy()) if len(seen)<40 else None; return s
coder.Decoder.tensor=spy; c,tok,w,I=fmt.unpack(raw,ints=True); i=0
for n,s,kind in fmt.names(c):
    if len(s)==1: i+=3; continue
    if n=='emb': b=int(seen[i][0,0]); r=np.cumsum(seen[i+1][:,0]); k=np.cumsum(seen[i+2][:,0]); break
    i+=4
q=I['emb']; B=(S/'hf/model.safetensors').read_bytes(); n=struct.unpack('<Q',B[:8])[0]; E0=np.frombuffer(B,'<f2',32000*288,8+n).reshape(32000,288).astype(np.float32)
v=json.load(open(S/'hf/tokenizer.json'))['model']['vocab']; pos={k_.replace('\u2581',' ').encode():z for k_,z in v.items()}
hat=q*2.0**((b+r[:,None]+k[None,:])/4); hit={a:pos[t] for a,t in enumerate(tok.toks) if t in pos}
err={a:float(((E0[z]-hat[a])**2).sum()/(E0[z]**2).sum()) for a,z in hit.items()}
from collections import Counter
print(q.shape,len(hit),'base',b,sorted(Counter(map(int,r)).items())[:60]); print('median err',np.median(list(err.values()))); print('k',k[:12])
step=2**((b+r)/4)
if len(sys.argv)<2:
    w2=[a for a in hit if re.fullmatch(rb" [A-Za-z]{3,6}",tok.toks[a])]
    for lo,hi in ((-9,-7),(4,5),(7,7),(10,10)): print(lo,[(a,tok.toks[a].decode(),int(r[a]),round(float(abs(E0[hit[a]]).max()),2)) for a in w2 if lo<=r[a]<=hi][:45])
    sys.exit()
elif 0:
    o=sorted(hit,key=lambda a:r[a]); words=[a for a in o if re.fullmatch(rb' ?[A-Za-z]{2,7}',tok.toks[a])]
    for a in words[:45]+words[len(words)//2:len(words)//2+15]+words[-60:]: print(a,tok.toks[a].decode(),int(r[a]),round(err[a],3),[int(x) for x in q[a][:6]],[round(float(x),2) for x in E0[hit[a]][:6]])
else:
    pick=[int(x) for x in sys.argv[1].split(',')]; cols=[int(x) for x in sys.argv[2].split(',')]
    d=dict(rows=pick,pieces=[tok.toks[a].decode() for a in pick],ints=[[int(q[a,j]) for j in cols] for a in pick],real=[[round(float(E0[hit[a]][j]),4) for j in cols] for a in pick],row=[int(r[a]) for a in pick],col=[int(k[j]) for j in cols],base=b,cut=int(sys.argv[3]),scale=float(sys.argv[4]),bytes=len(raw)); (R/'launch/media/src/motion/data07.js').write_text('window.D7='+json.dumps(d)+';\n'); print(d)
