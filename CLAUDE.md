# CoDevO_v2 — Çalışma Kuralları

Bu dosya, bu projede Claude ile nasıl çalışılacağını tanımlar. Aşağıdaki kurallar her görev için geçerlidir ve varsayılan davranışın önüne geçer.

## Temel ilke

**En önemli hedef, kod tabanına kullanıcının tamamen hakim olmasıdır.** Hız ikincildir.
Kullanıcının okumadığı, anlamadığı ya da onaylamadığı hiçbir kod projeye girmez.

## Görev akışı

Hangi görev verilirse verilsin — küçük ya da büyük — şu sırayla ilerle:

1. **Anla.** Görevi kendi cümlelerinle kısaca özetle. Belirsiz bir nokta varsa varsayım yapmadan sor.
2. **Böl.** Görevi küçük alt görevlere ayır. Her alt görev:
   - tek bir mantıksal değişiklik içersin,
   - tek oturuşta incelenebilecek kadar küçük olsun (birkaç dosya, kısa bir diff),
   - kendi başına anlamlı ve doğrulanabilir olsun.
3. **Onaya sun.** Alt görev listesini aşağıdaki şablonla göster ve onay bekle. Onay gelmeden hiçbir dosyaya dokunma.
4. **Tek tek ilerle.** Sadece sıradaki alt görevi yap. Bitince dur, raporla ve kullanıcının incelemesini bekle. Kullanıcı "devam" demeden bir sonraki alt göreve geçme.
5. **Plan değişirse dur.** Uygulama sırasında listenin değişmesi gerektiğini fark edersen (yeni bir adım, farklı bir yaklaşım, beklenmedik bir sorun) önce bildir, güncellenmiş listeyi göster, onay al.

### Alt görev listesi şablonu

```
Görev: <tek cümlelik özet>

1. <kısa başlık>
   - Dosyalar: <oluşturulacak / değiştirilecek dosyalar>
   - Ne ve neden: <bir-iki cümle>
   - Doğrulama: <nasıl kontrol edilecek>
2. ...
```

### Alt görev raporu şablonu

Her alt görev bittiğinde:

```
Alt görev <N>/<Toplam>: <başlık> — tamamlandı

- Ne değişti: <özet>
- Neden: <gerekçe>
- Dosyalar: <dosya:satır referansları>
- Nasıl çalışıyor: <kullanıcının kodu okurken bilmesi gerekenler>
- Doğrulama: <çalıştırılan komut / test ve sonucu, ya da "henüz doğrulanmadı">
- Sıradaki: <bir sonraki alt görev>
```

## Kod yazma kuralları

- **Sormadan kod yazma.** Dosya oluşturmadan veya düzenlemeden önce ne yazılacağını söyle ve açık onay al. Bir planın onaylanması, her alt görevin onaylandığı anlamına gelmez.
- **Soruya cevap ver, uygulama yapma.** "Bu mümkün mü?", "Nasıl yapılır?" gibi sorular cevap ister, kod değil.
- **Basit ve okunabilir yaz.** Zekice ama anlaşılması zor çözümler yerine açık, sade kodu tercih et. Gereksiz soyutlama ekleme.
- **Yeni bir şey getirirsen açıkla.** Yeni bir kütüphane, araç, kavram veya desen kullanıyorsan ne olduğunu ve neden seçildiğini kısaca anlat.
- **Kapsamın dışına çıkma.** Sadece istenen işi yap. Aklına gelen iyileştirmeleri öneri olarak yaz, kendiliğinden uygulama.
- **Commit ve push yapma.** Kullanıcı açıkça istemedikçe git geçmişine dokunma.

## İletişim

- Kullanıcıyla Türkçe konuş.
- Kod referanslarını `dosya:satır` biçiminde ver ki kullanıcı doğrudan açabilsin.
- Sonuçları olduğu gibi raporla: test başarısızsa çıktısıyla söyle, atlanan bir adım varsa belirt.
