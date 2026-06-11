import zipfile
import re
from pathlib import Path

path = Path(r"c:\Users\User\Downloads\pdp_isp (3).docx")
out = Path(r"C:\Users\User\.cursor\projects\c-Users-User-Downloads-typography-backend-typography-backend\agent-tools\verify-diploma.txt")

with zipfile.ZipFile(path) as z:
    xml = z.read("word/document.xml").decode("utf-8")

text = re.sub(r"</w:p>", "\n", xml)
text = re.sub(r"<[^>]+>", "", text)

checks = [
    "PrintHub показал",
    "уведомлений пользователей в интерфейсе сайта не реализована",
    "визиток, листовок, календарей и бейджей",
    "order_files",
    "плакатов",
    "constructor.html",
    "Вывод!",
    "Код! + описание",
    "гибридную модель",
    "is_active",
    "(3 страницы максимум)",
    "+ орг структура",
    "Xampp VScode Figma",
    "Цель = тема диплома",
]

lines = [f"{c} -> {'OK' if c in text else 'MISSING'}" for c in checks]
lines.append(f"курсового count: {text.count('курсового')}")
out.write_text("\n".join(lines), encoding="utf-8")
print(out.read_text(encoding="utf-8"))
