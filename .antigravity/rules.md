# Peraturan Pembangunan Projek WorldLife (Antigravity Rules)

## 1. Polisi Had Saiz Fail (Wajib Dipatuhi)
- **Had Saiz Fail (Soft Cap 600 baris / Hard Cap 800 baris):** Sebelum menambah ciri baharu ke mana-mana fail yang menghampiri 600 baris, wajib rancang atau pecahkan kepada modul domain berasingan (guna corak `Object.assign` / modul terasing) dan jangan longgokkan domain berlainan dalam satu fail monolith.
- Bagi modul UI modal (`window.Modals`), `js/ui/modals.js` dikekalkan untuk teras modal dan helper kongsi sahaja, manakala setiap domain berasingan dimuatkan melalui `Object.assign(window.Modals, { ... })` dalam fail `js/ui/modals_<domain>.js` dan didaftarkan selepas `js/ui/modals.js` dalam `index.html`.

## 2. Protokol Sebelum & Selepas Edit
1. Sentiasa rujuk `CODE_MAP.md` sebelum menyunting kod untuk mengelakkan duplikasi atau salah sasaran.
2. Kekalkan Bahasa Melayu moden yang semula jadi dan 100% bebas unsur agama.
3. Jalankan `node --check <fail.js>` pada setiap fail JavaScript yang diubah atau dicipta sebelum melapor selesai.
4. Kemas kini parameter `?v=...` dalam `index.html` bagi setiap fail JS yang diubah atau ditambah.
