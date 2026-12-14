# Son Teslim · EBYÜ ’26

Erzincan'da geçen, mobil ve masaüstü tarayıcılarda oynanan bir 3B kampüs ringi oyunu.

Öğrenciler biniş yurdunun önünde servise katılır. Yolculuk hemzemin geçitte durur. HEMZKOM uyarısı açıksa tren durur ve servis yerleşke yurduna devam eder. Diğer seçenekte çarpışma gerçekleşir ve oyuncu aynı kararı yeniden deneyebilir. Sefer puanı yolcu konforu, süre ve varışa göre hesaplanır.

| Kontrol | Masaüstü | Dokunmatik |
| --- | --- | --- |
| Sürüş | W/S veya ↑/↓, A/D veya ←/→ | Gaz ve fren pedalları, sürüklenebilir direksiyon |
| Kamera | 1 Dış, 2 Otobüs, 3 Tren, 4 Yolcu bölümü | Üstteki kamera düğmeleri ve otobüs içi yolcu düğmesi |
| Etrafa bak | Görüntüyü fareyle sürükle, Home ile ortala | Görüntüyü parmağınla sürükle, kabinlerde hedef düğmesiyle ortala |
| Duraklat | Escape veya üst çubuktaki düğme | Üst çubuktaki düğme |

Otomatik sürüş, gaz vermeden seferi denemeye olanak tanır. Motor, ray, korna ve kapı sesleri oyunda üretilir. Harita ve yapılar fotoğraflardan esinlenen temsili oyun modelleridir.

```sh
npm ci
npm run dev
npm test
npm run build
```

Three.js sahnesi ilk oynayışta yüklenir. Üç görünüm aynı sahneyi ve WebGL bağlamını paylaşır. Açılış illüstrasyonu oyun için üretildi. Oyun içi modeller ve efektler kodla çizilir.
