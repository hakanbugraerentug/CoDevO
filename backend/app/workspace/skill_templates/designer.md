# Dizayn

Bu projede arayüz (UI) işleri var. Ekranlara, bileşenlere ya da stillere dokunurken:

## Önce mevcut tasarımı bul
- Tasarım dosyalarını ve tasarım sistemini ara: `design/`, `docs/design`, Figma/HTML çıktıları,
  `tokens`, `theme`, `variables` gibi adlar taşıyan stil dosyaları.
- Projede zaten kullanılan bileşenleri, renkleri, yazı tiplerini ve boşluk değerlerini öğren.
  Yeni bir değer uydurmadan önce mevcut bir token ya da bileşen işini görüyor mu, bak.

## Yaparken
- Var olan bileşeni kullan ya da genişlet; aynı işi yapan ikinci bir bileşen yazma.
- Renk, boşluk ve yazı boyutunu doğrudan sayı olarak yazma; projenin token/değişkenlerini kullan.
- Ekran dar genişlikte de (telefon) bozulmamalı.
- Erişilebilirlik: anlamlı etiketler (`label`, `alt`, `aria-*`), klavyeyle kullanılabilirlik,
  yeterli renk kontrastı.
- Açık/koyu tema varsa ikisinde de çalıştığından emin ol.

## Bitirirken
- Değişikliğin hangi ekranları etkilediğini ve nasıl kontrol edileceğini raporunda yaz.
- Tasarım dosyasıyla uyuşmayan ya da kararsız kaldığın bir nokta varsa tahmin etme, raporda belirt.
