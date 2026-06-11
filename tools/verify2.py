import zipfile
import re
from pathlib import Path

path = Path(r"c:\Users\User\Downloads\pdp_isp (3).docx")
with zipfile.ZipFile(path) as z:
    xml = z.read("word/document.xml").decode("utf-8")
text = re.sub(r"</w:p>", "\n", xml)
text = re.sub(r"<[^>]+>", "", text)

checks = [
    "2.4 Разработка серверной части",
    "клиентская и серверная части составляют",
    "клиентскую часть (веб-интерфейс) и серверную часть",
    "Реализованная система объединяет",
    "интеграция с back-end реализована",
    "2.3 Разработка клиентской части",
    "прототип",
    "последующего переноса логики",
]
lines = []
for c in checks:
    n = text.count(c) if c not in ["прототип", "последующего переноса логики"] else text.lower().count(c.lower())
    lines.append(f"{c}: {n}")
Path(r"C:\Users\User\.cursor\projects\c-Users-User-Downloads-typography-backend-typography-backend\agent-tools\verify2.txt").write_text("\n".join(lines), encoding="utf-8")
