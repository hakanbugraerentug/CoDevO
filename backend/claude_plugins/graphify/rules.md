## graphify: kod grafiği

Bu repoda `graphify-out/` altında bir kod bilgi grafiği var: dosyalar, fonksiyonlar, aralarındaki
çağrılar ve birbirine bağlı modül grupları.

Kurallar:
- Kodla ilgili bir soruda ilk grep, arama ya da kaynak dosya okumasından önce
  `graphify query "<soru>"` çalıştır. Kodu keşfeden alt ajanlara verdiğin her prompt'a da bu
  kuralı ekle. Ham dosyaları yalnızca grafiğin ya da önceki bir okumanın gösterdiği satırlar için oku.
- İki parça arasındaki ilişki için `graphify path "<A>" "<B>"`, tek bir kavram için
  `graphify explain "<kavram>"` kullan. Bunlar küçük, odaklı bir alt grafik döndürür.
- `graphify-out/GRAPH_REPORT.md`'yi yalnızca genel mimari incelemesinde ya da query/path/explain
  yeterli bağlam vermediğinde oku.
- Kodu değiştirdikten sonra grafiği güncellemek için `graphify update .` çalıştır (yalnızca kod
  ayrıştırma; LLM ya da API kullanmaz).
- `graphify-out/` git'e eklenmez (`.git/info/exclude`'da); onu commit'leme.
