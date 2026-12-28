"""Convert the official SRVGGNetCompact checkpoint. Requires onnx and numpy."""
import collections,io,pickle,sys,zipfile
import numpy as np
import onnx
from onnx import helper as h, numpy_helper as nh
archive=zipfile.ZipFile(sys.argv[1])
class Reader(pickle.Unpickler):
 def persistent_load(self,obj):
  return np.frombuffer(archive.read("archive/data/"+obj[2]),dtype="<f4")
 def find_class(self,m,n):
  return {("collections","OrderedDict"):collections.OrderedDict,("torch","FloatStorage"):None,("torch._utils","_rebuild_tensor_v2"):lambda data,start,size,stride,*rest: data[start:start+np.prod(size)].reshape(size)}[(m,n)]
state=Reader(io.BytesIO(archive.read("archive/data.pkl"))).load()
weights=state.get('params_ema',state.get('params'))
nodes=[];init=[]
def const(name,array):
 init.append(nh.from_array(array,name))
 return name
prev='input'
for i in range(67):
 k='body.'+str(i)
 w=weights[k+'.weight']
 if w.ndim==4:
  node=h.make_node('Conv',[prev,const(k+'w',w),const(k+'b',weights[k+'.bias'])],[k],pads=[1]*4)
 else:
  node=h.make_node('PRelu',[prev,const(k+'w',w[:,None,None])],[k])
 nodes.append(node);prev=k
nodes.extend([h.make_node('DepthToSpace',[prev],['res'],blocksize=4,mode='CRD'),h.make_node('Resize',['input','',const('scale',np.array([1,1,4,4],dtype=np.float32))],['base'],mode='nearest',coordinate_transformation_mode='asymmetric',nearest_mode='floor'),h.make_node('Add',['base','res'],['output'])])
def tensor(name,n):return h.make_tensor_value_info(name,onnx.TensorProto.FLOAT,[1,3,n,n])
model=h.make_model(h.make_graph(nodes,'realesr-general-x4v3',[tensor('input',96)],[tensor('output',384)],init),opset_imports=[h.make_opsetid('',17)],ir_version=9)
onnx.checker.check_model(model,full_check=True)
onnx.save(model,'public/models/general.onnx')
