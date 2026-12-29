# Decode the Atlas mesh (BodyParts3D 4.0, CC BY 4.0) into numpy arrays.
# Format mirrors index.html: planar little-endian bytes, zigzag-encoded deltas.
import json,gzip,base64,numpy as np
APP='/home/claude/codexpkg/study_app_prebuild/atlas/app/'
D=json.load(open(APP+'body.json'))
M=json.load(open(APP+'mesh.json'))
raw=gzip.decompress(b''.join(base64.b64decode(r['gzip_base64']) for r in M))
raw=np.frombuffer(raw,np.uint8)
nv,ni=D['nv'],D['ni']; o=0
def un(n,nb):
    # nb planar byte-planes -> uint, then zigzag decode, then cumulative sum (delta)
    global o
    z=np.zeros(n,np.int64)
    for k in range(nb): z|=raw[o+k*n:o+(k+1)*n].astype(np.int64)<<(8*k)
    o+=n*nb
    d=np.where(z&1,-((z+1)>>1),z>>1)
    return np.cumsum(d)
pos=np.stack([un(nv,3) for _ in range(3)],1)   # quantized 0..65535
w=un(nv,3)                                      # 4th channel (unused here)
nor=np.stack([raw[o+k*nv:o+(k+1)*nv].view(np.int8) for k in range(3)],1); o+=3*nv
idx=un(ni,3)
print(pos.min(),pos.max(),idx.min(),idx.max(),nv,ni,o,len(raw))
np.savez_compressed('decoded.npz',pos=pos.astype(np.uint16),nor=nor,idx=idx.astype(np.uint32))
