import json,struct,numpy as np
def load(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); B=b[20+n+8:]
    def acc(i):
        a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; t={5126:'f4',5123:'u2',5121:'u1',5125:'u4'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); s=v.get('byteStride'); 
        if s and s!=c*np.dtype(t).itemsize: return np.array([np.frombuffer(B,t,c,o+k*s) for k in range(a['count'])])
        return np.frombuffer(B,t,c*a['count'],o).reshape(-1,c)
    return J,acc,B
if __name__=='__main__':
    J,acc,B=load('package/dist/profiles/generic-hand/right.glb')
    print(J.keys(),[m.get('name') for m in J.get('materials',[])],len(J.get('images',[])))
    for m in J['meshes']:
        for p in m['primitives']: print(m.get('name'),{k:acc(v).shape for k,v in p['attributes'].items()},acc(p['indices']).shape)
    P=acc(J['meshes'][0]['primitives'][0]['attributes']['POSITION']); print(P.min(0),P.max(0))
    for i,n in enumerate(J['nodes']): print(i,n.get('name'),[round(x,4) for x in n.get('translation',[0]*3)],[round(x,3) for x in n.get('rotation',[0,0,0,1])],n.get('children'),n.get('scale'),n.get('mesh'))
    print(J['skins'][0]['joints'])
