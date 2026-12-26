import glob, os, subprocess
from PIL import Image, ImageOps
from concurrent.futures import ProcessPoolExecutor
def job(p):
    o=p[:-4]
    env={**os.environ,'OMP_THREAD_LIMIT':'1'}
    if not os.path.exists(o+'.b.txt'):
        im=Image.open(p).convert('L'); im=im.resize((int(im.width*1.5),int(im.height*1.5)),Image.LANCZOS)
        im=im.point(lambda v:255 if v>150 else 0); im.save(o+'.b.png')
        subprocess.run(['tesseract',o+'.b.png',o+'.b','--psm','6','-l','por'],capture_output=True,env=env)
    if not os.path.exists(o+'.e.txt'):
        subprocess.run(['tesseract',p,o+'.e','--psm','6','-l','eng'],capture_output=True,env=env)
ps=[p for p in glob.glob('/tmp/acv/mg82/crop/*.png') if '.b.' not in p]
with ProcessPoolExecutor(2) as ex: list(ex.map(job,ps))
