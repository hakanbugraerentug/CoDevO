"""
Projeye özel Claude plugin'i: <proje>/claude/plugin/. İçinde açık modüllerin skill'leri var.

    plugin/
        .claude-plugin/plugin.json
        skills/<skill_adı>/SKILL.md      (yalnızca açık modüller)

claude -p bu klasörü `--plugin-dir` ile alır. Plugin repo dışında durduğu için müşterinin
reposuna hiçbir dosya eklenmez. Plugin'deki skill'ler "codevo:" önekiyle görünür
(ör. codevo:designer).

Bir SKILL.md iki parçadan oluşur:
- Üst bilgi (name, description): aşağıdaki MODULE_SKILLS tablosundan. Claude, skill'i ne zaman
  kullanacağına description'a bakarak karar verir.
- Gövde: projeye özel içerik varsa (project_modules.md) o, yoksa skill_templates/<modül>.md.
"""

import json
import shutil
from pathlib import Path

# Varsayılan gövdeler. Dosya adı modül id'si: skill_templates/designer.md ...
TEMPLATES_DIR = Path(__file__).parent / "skill_templates"

# Modül id'si → skill adı ve açıklaması. Skill adları küçük harf ve tire olmalı
# (security_reviewer → security-reviewer).
MODULE_SKILLS = {
    "designer": {
        "name": "designer",
        "description": "Arayüz (UI) tasarımı ve görsel değişiklikler. Ekran, bileşen, stil, renk, "
        "yerleşim ya da tasarım dosyalarıyla ilgili bir iş yapılırken kullan.",
    },
    "documenter": {
        "name": "documenter",
        "description": "Proje dokümanları. README, docs/ klasörü, API dokümanı ya da kod "
        "değişikliğinin dokümana yansıtılması gerektiğinde kullan.",
    },
    "structurer": {
        "name": "structurer",
        "description": "Projenin mimarisi ve kod yazım kuralları. Yeni dosya, modül ya da katman "
        "eklerken, kod yazarken ve yapıyı değiştirirken kullan.",
    },
    "tester": {
        "name": "tester",
        "description": "Testler. Kod değiştirildikten sonra testleri çalıştırırken, yeni test "
        "yazarken ya da başarısız bir testi incelerken kullan.",
    },
    "deployer": {
        "name": "deployer",
        "description": "Canlıya alma: Kubernetes / Rancher manifestleri, Helm chart'ları, "
        "Dockerfile ve CI/CD ayarları. Dağıtımla ilgili dosyalara dokunurken kullan.",
    },
    "security_reviewer": {
        "name": "security-reviewer",
        "description": "Güvenlik incelemesi. Kimlik doğrulama, yetki, kullanıcı girdisi, gizli "
        "bilgi ya da bağımlılıklarla ilgili değişikliklerde ve güvenlik açığı raporlarken kullan.",
    },
    "analyzer": {
        "name": "analyzer",
        "description": "Kod analizi: projenin yapısını, akışlarını ve bağımlılıklarını anlamak. "
        "Kodu değiştirmeden önce ilgili kısmı keşfederken ya da kod hakkında soru "
        "cevaplarken kullan.",
    },
}


def skill_markdown(module_id: str, body: str) -> str:
    """Bir modülün SKILL.md içeriği: üst bilgi + gövde."""
    skill = MODULE_SKILLS[module_id]
    # json.dumps ile tırnak içine alınır: açıklamada ":" gibi YAML'ı bozacak karakterler olabilir.
    return (
        "---\n"
        f"name: {skill['name']}\n"
        f"description: {json.dumps(skill['description'], ensure_ascii=False)}\n"
        "---\n\n"
        f"{body.strip()}\n"
    )


def write_plugin(plugin_dir: Path, project: dict, module_mds: dict[str, str]) -> None:
    """
    Plugin klasörünü baştan yazar.

    module_mds: modül id'si → projeye özel gövde (project_modules.md). Olmayan modüller için
    varsayılan şablon kullanılır. Yalnızca projede açık (enabled) modüller yazılır.
    """
    manifest_dir = plugin_dir / ".claude-plugin"
    manifest_dir.mkdir(parents=True, exist_ok=True)
    manifest = {
        "name": "codevo",
        "description": f"CoDevO: {project['title']} projesinin modül skill'leri.",
        "version": "1.0.0",
    }
    (manifest_dir / "plugin.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    # skills/ her seferinde silinip yeniden yazılır: kapatılan bir modülün skill'i böylece
    # kendiliğinden gider, eskiden kalan dosya olmaz.
    skills_dir = plugin_dir / "skills"
    shutil.rmtree(skills_dir, ignore_errors=True)

    for module_id, state in project["modules"].items():
        if not state["enabled"]:
            continue
        body = module_mds.get(module_id)
        if not body:
            body = (TEMPLATES_DIR / f"{module_id}.md").read_text(encoding="utf-8")

        skill_dir = skills_dir / MODULE_SKILLS[module_id]["name"]
        skill_dir.mkdir(parents=True)
        (skill_dir / "SKILL.md").write_text(skill_markdown(module_id, body), encoding="utf-8")
