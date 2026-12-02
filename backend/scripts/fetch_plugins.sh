#!/usr/bin/env bash
#
# caveman, ponytail ve superpowers Claude Code plugin'lerini sabit bir commit'ten indirir.
#
#   Kullanım:  backend/scripts/fetch_plugins.sh <WORKSPACES_DIR>/_shared/plugins
#
# Neden bu betik var: Hedef sunucuda GitHub'a erişim yok, plugin'ler marketplace'ten kurulamaz.
# Plugin'ler GitHub'a erişebilen bir makinede bu betikle bir kez indirilir; çıkan klasör
# incelenir ve sunucudaki aynı yola kopyalanır. claude -p onları `--plugin-dir` ile yükler
# (bkz. backend/docs/workspace.md).
#
# Commit'ler sabit: plugin'in içeriği (prompt'lar, hook'lar) kendiliğinden değişmez. Yeni bir
# sürüme geçmek için aşağıdaki commit'i değiştirip betiği yeniden çalıştırın ve farkı okuyun.

set -euo pipefail

TARGET="${1:?Kullanım: $0 <WORKSPACES_DIR>/_shared/plugins}"

# fetch <ad> <github adresi> <commit>
# Yalnızca o commit'i indirir (geçmiş gelmez), sonra .git'i siler: elde düz bir klasör kalır.
fetch() {
  local name="$1" url="$2" commit="$3"
  local dir="$TARGET/$name"

  rm -rf "$dir"
  mkdir -p "$dir"
  git -C "$dir" init -q
  git -C "$dir" fetch -q --depth 1 "$url" "$commit"
  git -C "$dir" checkout -q FETCH_HEAD
  rm -rf "$dir/.git"
  echo "$name: $commit → $dir"
}

# caveman v5.1.0: cevapları kısaltarak çıktı token'ını azaltır.
fetch caveman https://github.com/JuliusBrussee/caveman 41d4d9afb04a62a4ced3285326998b44895493b1

# ponytail v5.3.3: gereğinden fazla kod yazılmasını engeller (YAGNI, en sade çözüm).
fetch ponytail https://github.com/DietrichGebert/ponytail ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10

# superpowers v7.0.2: TDD, sistematik hata ayıklama, doğrulama gibi çalışma disiplini skill'leri.
fetch superpowers https://github.com/obra/superpowers 22f0b463e7a5e579904dd6211a520321035526f7

# caveman'ın şu skill'leri kaldırılır:
# - "Caveman Cloud" skill'leri (setup, discover, evidence-review, manage, optimize, learn):
#   dış bir servise (caveman.so) bağlanıyorlar; projenin kodu ya da bilgileri dışarı çıkmamalı.
# - caveman-compress: CLAUDE.md gibi dosyaları yeniden yazıyor ve kendi başına claude/API çağırıyor.
for skill in setup discover evidence-review manage optimize learn compress; do
  rm -rf "$TARGET/caveman/skills/caveman-$skill"
done
echo "caveman: bulut ve compress skill'leri kaldırıldı."

# superpowers'tan yalnızca using-superpowers, systematic-debugging, test-driven-development ve
# verification-before-completion kalır. claude -p'de karşıda kullanıcı yok, Claude'un Bash'i ve alt
# ajanı da kapalı. Kaldırılanlar:
# - brainstorming, writing-plans: tasarım/plan dosyasını repoya yazıp kullanıcı onayı bekliyorlar
#   (backend'in commit'iyle müşterinin reposuna girerdi). brainstorming ayrıca yerel sunucu açıyor.
# - executing-plans, subagent-driven-development, dispatching-parallel-agents: betik ve alt ajan istiyor.
# - using-git-worktrees, finishing-a-development-branch: worktree açıp merge/push/PR soruyor; dalı
#   backend yönetiyor.
# - requesting-code-review, receiving-code-review: alt ajan istiyor ve commit'i Claude'un attığını
#   varsayıyor.
# - writing-skills, diagnosing-superpowers: gece işiyle ilgisiz.
# SessionStart hook'u kalır: her oturumun başında using-superpowers'ı Claude'a verir.
for skill in brainstorming writing-plans executing-plans subagent-driven-development \
  dispatching-parallel-agents using-git-worktrees finishing-a-development-branch \
  requesting-code-review receiving-code-review writing-skills diagnosing-superpowers; do
  rm -rf "$TARGET/superpowers/skills/$skill"
done
echo "superpowers: gece çalışmasına uymayan 11 skill kaldırıldı."
