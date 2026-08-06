# Capti Study Tutor

Chrome extension Manifest V3 untuk mengambil screenshot pada area tertentu,
meminta OpenAI memilih salah satu opsi, lalu menandai opsi yang cocok dengan
titik abu-abu.

Capti dibuat untuk penggunaan pribadi pada halaman milik sendiri. Extension
berjalan hanya setelah dipicu oleh pengguna melalui shortcut atau popup.

## Fitur

- Memilih area halaman tanpa lapisan gelap saat mode capture.
- Mengirim hanya area yang dipilih, bukan seluruh screenshot.
- Mendukung semua halaman `http://` dan `https://` tanpa konfigurasi domain.
- Menggunakan OpenAI Responses API dengan input gambar.
- Meminta Structured Output berisi `choice_label` dan `choice_text`.
- Mencocokkan teks keluaran AI dengan teks opsi pada halaman.
- Menampilkan marker berupa titik abu-abu kecil pada opsi yang cocok.
- Marker tetap mengikuti posisi opsi ketika halaman digulir.
- Model OpenAI dan shortcut capture dapat dikonfigurasi.
- Tidak menyimpan gambar maupun riwayat hasil secara lokal.

## Persyaratan

- Google Chrome versi 116 atau lebih baru.
- OpenAI API key dengan billing API yang aktif.
- Halaman target menggunakan protokol HTTP atau HTTPS.

Langganan ChatGPT dan billing OpenAI API dikelola secara terpisah.

## Instalasi

1. Buka `chrome://extensions`.
2. Aktifkan **Developer mode**.
3. Klik **Load unpacked**.
4. Pilih folder:

   ```text
   C:\wamp64\www\capti
   ```

5. Buka detail **Capti Study Tutor**.
6. Klik **Extension options**.

## Konfigurasi OpenAI

1. Buat API key melalui
   [OpenAI API Keys](https://platform.openai.com/api-keys).
2. Buka halaman Options Capti.
3. Tempel key ke kolom **OpenAI API key**.
4. Biarkan model `gpt-5.6-sol` atau masukkan model vision lain yang tersedia.
5. Klik **Simpan pengaturan**.

API key disimpan di `chrome.storage.local` dan dibatasi ke trusted extension
contexts. Jangan menanam API key di source code atau membagikan extension yang
sudah berisi key.

## Konfigurasi Shortcut

Shortcut bawaan:

```text
Ctrl + Shift + ,
```

Untuk menggantinya:

1. Buka **Extension options**.
2. Cari bagian **Shortcut capture**.
3. Klik **Atur shortcut**.
4. Masukkan kombinasi tombol pada halaman shortcut Chrome.

Shortcut juga dapat diatur langsung melalui:

```text
chrome://extensions/shortcuts
```

Chrome mengelola shortcut extension secara langsung sehingga shortcut tidak
dapat diubah oleh JavaScript extension.

## Penggunaan

1. Buka halaman HTTP atau HTTPS yang berisi pertanyaan dan opsi.
2. Tekan `Ctrl+Shift+,` atau klik ikon Capti lalu **Pilih area latihan**.
3. Tarik kursor mengelilingi pertanyaan beserta opsi yang ingin dianalisis.
4. Lepaskan tombol mouse.
5. Capti mengirim potongan gambar dan daftar teks opsi ke OpenAI.
6. Titik abu-abu muncul di sisi kanan opsi yang dipilih AI.

Tekan `Esc` untuk membatalkan pemilihan area.

Untuk mencoba melalui WAMP, buka:

```text
http://localhost/capti/demo.html
```

## Cara Kerja

1. Service worker memeriksa bahwa halaman menggunakan HTTP atau HTTPS.
2. Content script menampilkan pemilih area transparan.
3. Screenshot tab diambil dan dipotong sesuai area pilihan.
4. Content script mengumpulkan kandidat teks opsi yang terlihat pada area.
5. Gambar dan kandidat opsi dikirim ke OpenAI Responses API.
6. API mengembalikan JSON terstruktur seperti:

   ```json
   {
     "choice_label": "B",
     "choice_text": "Teks lengkap opsi yang dipilih"
   }
   ```

7. Content script menormalisasi dan mencocokkan `choice_text` dengan elemen
   halaman.
8. Elemen marker abu-abu ditempatkan pada opsi yang cocok.

Request menggunakan `store: false`, sehingga response tidak diminta untuk
disimpan oleh OpenAI.

## Permission

Permission yang digunakan:

- `activeTab`: mengakses tab aktif setelah tindakan pengguna.
- `scripting`: memasukkan content script dan CSS pada tab aktif.
- `storage`: menyimpan API key dan konfigurasi model.
- `https://api.openai.com/*`: mengirim request ke OpenAI API.

Capti tidak meminta akses host permanen ke seluruh situs. Akses halaman diberikan
sementara oleh `activeTab` ketika extension dipicu pengguna.

## Privasi dan Keamanan

- Hanya area yang dipilih yang dikirim ke OpenAI.
- Screenshot tidak disimpan ke riwayat lokal.
- Teks hasil AI tidak disimpan ke riwayat lokal.
- API key tidak dimasukkan ke repository.
- Penggunaan OpenAI API dapat menimbulkan biaya.

Penyimpanan API key di extension browser hanya cocok untuk penggunaan pribadi.
Untuk distribusi ke banyak pengguna, gunakan backend sendiri agar secret tetap
berada di server.

## Struktur File

- `manifest.json`: konfigurasi Manifest V3, permission, dan shortcut.
- `background.js`: capture tab, validasi halaman, dan request OpenAI.
- `content.js`: seleksi area, cropping, pencocokan teks, dan marker.
- `content.css`: garis seleksi, marker abu-abu, dan notifikasi error.
- `options.html`, `options.css`, `options.js`: API key, model, dan shortcut.
- `popup.html`, `popup.css`, `popup.js`: kontrol capture dari toolbar.
- `demo.html`: halaman pengujian lokal melalui WAMP.

## Pengembangan

Setelah mengubah source:

1. Buka `chrome://extensions`.
2. Klik **Reload** pada Capti Study Tutor.
3. Refresh halaman target.
4. Jalankan capture kembali.

Pemeriksaan sintaks:

```powershell
node --check background.js
node --check content.js
node --check options.js
node --check popup.js
Get-Content -Raw manifest.json | ConvertFrom-Json | Out-Null
```

## Troubleshooting

### Shortcut tidak bekerja

- Periksa shortcut melalui `chrome://extensions/shortcuts`.
- Pastikan shortcut tidak digunakan Chrome atau extension lain.
- Refresh halaman setelah extension di-reload.

### Marker tidak muncul

- Pastikan area capture mencakup pertanyaan dan seluruh opsi.
- Gunakan opsi yang memiliki teks terlihat pada halaman.
- Periksa apakah teks hasil OCR berbeda jauh dari teks DOM.
- Pastikan API key, model, dan billing API valid.

### Extension tidak berjalan pada halaman tertentu

Chrome tidak mengizinkan content script pada halaman internal seperti
`chrome://`, Chrome Web Store, dan beberapa halaman terlindungi lainnya. Gunakan
halaman HTTP atau HTTPS biasa.

### API mengembalikan error

- `401`: API key tidak valid atau sudah dicabut.
- `429`: kuota, billing, atau rate limit tercapai.
- `model_not_found`: model tidak tersedia untuk project API tersebut.

## Dokumentasi

- [Chrome Commands API](https://developer.chrome.com/docs/extensions/reference/api/commands)
- [Chrome captureVisibleTab](https://developer.chrome.com/docs/extensions/reference/api/tabs)
- [OpenAI image inputs](https://developers.openai.com/api/docs/guides/images-vision)
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
