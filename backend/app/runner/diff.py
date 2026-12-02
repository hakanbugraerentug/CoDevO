"""
`git show` çıktısını (birleşik diff, unified diff) Bitmiş Görevler'in dosya listesine çevirir.

Çıkan biçim frontend'deki DiffFile ile aynı (frontend/src/pages/completed/completedTasks.ts):
    { "path": "src/a.py", "is_new": false, "lines": ["@@ -1,2 +1,3 @@", " a", "-b", "+B"] }
lines'taki her satırın ilk karakteri türünü söyler: ' ' bağlam, '+' eklenen, '-' silinen,
'@' hunk başlığı.
"""


def parse_unified_diff(patch: str) -> list[dict]:
    """Bir commit'in diff'ini dosya dosya ayırır. İkili (binary) dosyaların satırı olmaz."""
    files: list[dict] = []
    current: dict | None = None
    # Dosya başlığındayız ("diff --git" ile ilk "@@" arası): "--- a/x" ve "+++ b/x" satırları
    # içerik değil, başlıktır.
    in_header = False

    for line in patch.splitlines():
        if line.startswith("diff --git "):
            # "diff --git a/src/x.py b/src/x.py" → yol, başlıkta daha iyisi yoksa buradan.
            path = line.split(" b/", 1)[1] if " b/" in line else line.removeprefix("diff --git ")
            current = {"path": path, "is_new": False, "lines": []}
            files.append(current)
            in_header = True
            continue
        if current is None:
            continue

        if in_header:
            if line.startswith("new file mode"):
                current["is_new"] = True
            elif line.startswith("rename to "):
                current["path"] = line.removeprefix("rename to ")
            elif line.startswith("+++ b/"):
                current["path"] = line.removeprefix("+++ b/")
            elif line.startswith("@@"):
                in_header = False
                current["lines"].append(line)
            # Diğer başlık satırları (index, --- a/x, +++ /dev/null, deleted file mode,
            # "Binary files ... differ") gösterilmez.
            continue

        if line.startswith("\\"):
            # "\ No newline at end of file": satır değil, bir not.
            continue
        current["lines"].append(line)

    return files
