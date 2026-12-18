from pathlib import Path
import shutil,zipfile,hashlib,sys,subprocess
from PIL import Image
root=Path(r'D:\MAA\SU_VIET_KIEN_QUOC_AULAC\OUTPUT')
base=Path(__file__).resolve().parent
final=root/'01_SAN_PHAM_TRUC_QUAN'
out=final/'SuViet_AuLac_V4_Dot'
qa=root/'02_NHAT_KY_HE_THONG_AI/V4_Dot'
ref=Path(r'D:\MAA\SU_VIET_KIEN_QUOC_AULAC\INPUT\SU_VIET_KIEN_QUOC_AULAC\04_QA_BUILDS\contact_sheets\dot_v3_compare_1to1\02_Toan_Canh_Kien_Quoc_Ngay_2_AFTER.jpg')
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
if sys.argv[1]=='build':
 src=base/'AuLac'
 assert not out.exists()
 shutil.copytree(src,out)
 qa.mkdir(parents=True,exist_ok=True)
 files=[f for f in src.rglob('*') if f.is_file()]
 assert all(digest(f)==digest(out/f.relative_to(src)) for f in files)
 with (qa/'SHA256.txt').open('w') as log:
  for f in files:print(digest(f),f.relative_to(src),file=log)
 archive=final/'SuViet_AuLac_V4_Dot.zip'
 with zipfile.ZipFile(archive,'x',zipfile.ZIP_DEFLATED) as z:
  for f in files:z.write(out/f.relative_to(src),f.relative_to(src))
 with zipfile.ZipFile(archive) as z:
  assert z.testzip()==None
 print('files, zip size',len(files),archive.stat().st_size)
else:
 proof=final/'Anh_V4_Dot'
 proof.mkdir(exist_ok=True)
 for f in ['city','cover','war','river','report','plan']:
  shutil.copy2(base/(f+'.jpg'),proof/(f+'.jpg'))
 for f in ['balance.cjs','dotbalance.cjs','qa_dot.py','qa_real.py','compare.py','dotplan.py','release_au.py']:
  if (base/f).is_file():shutil.copy2(base/f,qa/f)
 assert Image.open(ref).size==Image.open(base/'city.jpg').size==(1600,900)
 subprocess.run([sys.executable,'-X','utf8',r'C:\Users\theph\.codex\build_1to1_blink_compare_pairs_cli.py','--before',str(ref),'--after',str(base/'city.jpg'),'--out-dir',str(proof/'Doi_chieu_Dot_V4'),'--auto-roi-crops'],check=True)
 print('All verified')
