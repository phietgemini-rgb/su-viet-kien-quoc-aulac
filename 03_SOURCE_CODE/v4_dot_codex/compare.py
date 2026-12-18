from pathlib import Path
from zipfile import ZipFile
z=ZipFile(r'D:\MAA\SU_VIET_KIEN_QUOC_AULAC\INPUT\SU_VIET_KIEN_QUOC_AULAC\04_QA_BUILDS\releases\SuViet_KienQuoc_AuLac_V3_1_DOT.zip')
source=Path(r'D:\MAA\SU_VIET_KIEN_QUOC_AULAC\OUTPUT\01_SAN_PHAM_TRUC_QUAN\SuViet_AuLac_V3_1')
print(z.namelist()[:2])
print(sum(any(n.endswith(f.relative_to(source).as_posix()) and z.read(n)==f.read_bytes() for n in z.namelist()) for f in source.rglob('*') if f.is_file()),'identical')
s=Path('../balance.cjs').read_text(encoding='utf8').replace("'engine/battle_engine'","'engine/battle_engine','engine/campaign'").replace('city.perks={power:0,guard:0,haste:0};',"SVKQ.Campaign.setup({planner:city,battle},process.argv[4]||'hard');").replace("const order=cases[label][i]||[];", "const order=cases[label][i]||(label==='Không xây'?[]:i===5?['07tower','08tower','15tower']:i===6?['07','08']:[]);").replace('JSON.stringify(summary)','""')
Path('../balance4.cjs').write_text(s,encoding='utf8')
