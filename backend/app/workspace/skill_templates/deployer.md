# Canlıya alma

Bu proje Kubernetes / Rancher üzerinde çalışıyor. Dağıtımla ilgili dosyalara dokunurken:

## Önce dağıtım düzenini bul
- `Dockerfile`, `docker-compose*`, `k8s/`, `deploy/`, `manifests/`, `helm/`, `charts/`,
  `kustomization.yaml`, Rancher/Fleet dosyaları (`fleet.yaml`), CI/CD ayarları
  (`azure-pipelines.yml`, `.gitlab-ci.yml`, `Jenkinsfile`).
- Ortamların (dev/test/prod) nasıl ayrıldığını öğren: ayrı değer dosyaları, overlay'ler.

## Yaparken
- Kümede hiçbir şeyi çalıştırma ya da değiştirme: `kubectl apply/delete`, `helm install/upgrade`,
  `docker push` gibi komutlar yasak. Yalnızca dosyaları düzenle.
- Gizli bilgileri (şifre, token, sertifika) manifestlere ya da değer dosyalarına yazma; projenin
  kullandığı Secret / vault yöntemine referans ver.
- Uygulamaya yeni bir ortam değişkeni, port ya da kalıcı disk eklediysen ilgili manifest ve Helm
  değerlerini de güncelle.
- Kaynak limitleri, sağlık kontrolleri (liveness/readiness) ve imaj etiketlerinde projenin
  mevcut kalıbını izle; `latest` etiketi ekleme.
- Mümkünse yerel doğrulama yap: `helm lint`, `helm template`, `kubectl --dry-run=client`,
  `kustomize build` (projede bu araçlar varsa).

## Bitirirken
- Hangi ortamları etkilediğini ve canlıya alırken nelere dikkat edilmesi gerektiğini raporla.
