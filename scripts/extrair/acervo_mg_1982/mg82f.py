import pickle, os, sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
import subprocess
info=pickle.load(open('/tmp/acv/work/mg82info.pkl','rb'))
def job(item):
    ib,(pg,half,x0,xmax,ys,yc)=item
    if ys is None: return
    if yc is None: yc=ys+420
    o=f'/tmp/acv/mg82/crop/{ib}'
    if os.path.exists(o+'.txt'): return
    im=Image.open(f'/tmp/acv/mg82/ocr/{pg:03d}.png')
    im.crop((max(0,x0-40),ys+35,xmax+40,yc-5)).save(o+'.png')
    subprocess.run(['tesseract',o+'.png',o,'--psm','6','-l','por'],capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
with ProcessPoolExecutor(2) as ex: list(ex.map(job,info.items()))
