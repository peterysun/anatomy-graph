"""Stage only public PWA files. Keep tests, native dependencies and private QA artifacts out."""
from pathlib import Path
import shutil, re, sys
root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]) if len(sys.argv)>1 else root/'native/www'
target.mkdir(exist_ok=True,parents=True)
shell=(root/'sw.js').read_text().split('const shell=')[1].split(';')[0]
files=set(re.findall("'([^']+)'",shell))-{'./'}
files.update(['README.md','.nojekyll','sw.js','ct.bin','lab.bin','neuro.bin','skin.bin','rig.bin','life.bin','shape.bin','attach.bin'])
files.update(p.name for p in root.glob('photo_*.webp'))
files.update('vendor/'+p.name for p in (root/'vendor').iterdir())      # PDF reader, loaded only when a PDF is imported
assert all('/' not in s or s.startswith('vendor/') for s in files)
(target/'vendor').mkdir(exist_ok=True)
for name in sorted(files):
    shutil.copyfile(root/name,target/name)
assert not set(re.findall(r'<script src="([^"]+)"',(target/'index.html').read_text()))-files
print(len(files),'assets staged in',target)
