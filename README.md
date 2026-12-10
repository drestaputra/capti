# Capti Study Tutor

Chrome extension Manifest V3 untuk mengambil screenshot satu layar atau area tertentu,
meminta AI menjawab pertanyaan, lalu menampilkan titik abu-abu pada opsi
terpilih atau teks abu-abu untuk pertanyaan tanpa pilihan. Capti ditujukan
untuk penggunaan pribadi pada halaman milik sendiri.

## Fitur

- Capture area tanpa overlay gelap.
- Capture bagian tab yang terlihat dengan menekan tombol mouse kiri dan kanan bersamaan.
- Mendukung hasil crop PNG dan JPEG pada Codex bridge.
- Context file tetap yang diunggah satu kali dan digunakan pada setiap capture.
- Berjalan pada halaman HTTP dan HTTPS setelah dipicu pengguna.
- Pilihan koneksi OpenAI API key atau Codex CLI lokal.
- Marker titik abu-abu pada opsi yang teksnya cocok.
- Jawaban teks abu-abu di kanan bawah tab untuk pertanyaan tanpa pilihan.
- Shortcut capture dapat diatur melalui Chrome.
- Screenshot sementara tidak disimpan; session context Codex bertahan sampai context dihapus.

## Instalasi extension

1. Buka `chrome://extensions`.
2. Aktifkan **Developer mode**.
3. Klik **Load unpacked**.
4. Pilih folder `C:\wamp64\www\capti`.
5. Buka detail **Capti Study Tutor**, lalu pilih **Extension options**.

Setelah source diubah, klik **Reload** pada halaman extension dan refresh tab
target.

## Metode koneksi

### OpenAI API key

1. Buka halaman Options Capti.
2. Pilih **OpenAI API key**.
3. Masukkan API key dan nama model.
4. Klik **Simpan pengaturan**.

Key disimpan di `chrome.storage.local` dan akses storage dibatasi ke trusted
extension contexts. Jangan masukkan key ke source code atau membagikan profil
extension yang sudah berisi key.

### Codex CLI lokal

Mode ini tidak memerlukan API key di extension. Bridge lokal menjalankan
`codex exec` dan menggunakan sesi login Codex yang sudah tersimpan pada komputer.
File autentikasi Codex tidak dibaca atau disalin oleh Capti.

Persyaratan:

- Node.js tersedia.
- Dependency proyek sudah dipasang dengan `npm install`.
- Codex CLI sudah login menggunakan akun ChatGPT/Codex.

Siapkan login sekali:

```powershell
npm install
npm run codex:login
npm run codex:status
```

Jalankan bridge dari folder proyek dan biarkan terminal tetap terbuka:

```powershell
cd C:\wamp64\www\capti
npm run bridge
```

Bridge otomatis memakai CLI resmi yang terpasang lokal di `node_modules`, jadi
tidak bergantung pada executable Microsoft Store. `CAPTI_CODEX_COMMAND` hanya
diperlukan jika ingin memakai executable lain:

```powershell
$env:CAPTI_CODEX_COMMAND = "C:\path\ke\codex.exe"
npm run bridge
```

Kemudian:

1. Reload extension melalui `chrome://extensions`.
2. Buka Options Capti.
3. Pilih **Codex CLI (lokal)**.
4. Biarkan URL `http://127.0.0.1:3210`.
5. Klik **Uji bridge**. Tombol ini memeriksa bridge sekaligus status login Codex.
6. Klik **Simpan pengaturan**.

Bridge hanya bind ke `127.0.0.1`, hanya menerima origin extension Chrome, dan
menjalankan Codex dengan sandbox `read-only`. Screenshot sementara dihapus setelah
proses selesai. Tanpa context tetap, sesi `codex exec` bersifat ephemeral. Dengan
context tetap, session dipertahankan agar file tidak perlu dikirim ulang dan hasil
tetap dibatasi oleh JSON Schema.

> Catatan: login ChatGPT/Codex dan billing OpenAI API adalah dua metode autentikasi
> berbeda. Mode Codex memakai hak akses dan batas penggunaan akun Codex Anda;
> mode API key memakai project API dan billing API.

## Model

Kolom **Model** dipakai pada kedua metode koneksi. Default proyek adalah
`gpt-5.6-sol`. Ganti hanya jika model lain tersedia untuk akun atau project Anda.

## Shortcut capture

Shortcut bawaan:

```text
Ctrl + Shift + ,
```

Untuk mengubahnya, klik **Atur shortcut** pada Options atau buka
`chrome://extensions/shortcuts`. Chrome mengelola shortcut extension secara
langsung.

Untuk menangkap satu layar, tekan tombol mouse kiri dan kanan bersamaan di
halaman web. Jika menu klik kanan terbuka, tahan kiri dahulu, lalu tekan kanan.

## Penggunaan

1. Buka halaman HTTP atau HTTPS yang memuat pertanyaan.
2. Jika diperlukan, buka popup Capti dan pilih file pada **Context tetap**.
3. Tekan tombol mouse kiri dan kanan bersamaan untuk menangkap bagian tab yang
   terlihat. Untuk capture area, tekan `Ctrl+Shift+,` atau klik **Pilih area
   latihan**, lalu tarik seleksi mengelilingi pertanyaan dan opsi.
4. Capti mengirim gambar, teks opsi, dan attachment melalui metode yang dipilih.
5. Titik abu-abu muncul di opsi yang cocok. Untuk pertanyaan tanpa pilihan,
   jawaban teks abu-abu muncul di kanan bawah tab.
6. Context dipakai kembali sampai diganti atau dihapus melalui popup.

Context dibatasi satu file maksimal 5 MB. Format yang dapat dipilih meliputi PDF,
dokumen Office, file teks/data, PNG, dan JPEG. Metadata dan salinan lokal disimpan
di `chrome.storage.local`. Pada mode OpenAI, file diunggah sekali ke Files API dan
capture berikutnya hanya mengirim `file_id`. Pada mode Codex, bridge menyimpan file
lokal dan melanjutkan session Codex yang sama; session otomatis diperbarui setelah
20 capture agar riwayat tidak tumbuh tanpa batas.

Tekan `Esc` untuk membatalkan capture. Demo lokal tersedia di
`http://localhost/capti/demo.html`.

## Alur kerja

1. Content script mendeteksi pintasan mouse atau menampilkan pemilih area transparan.
2. Service worker mengambil screenshot tab yang terlihat. Content script
   menyiapkan gambar dari satu layar atau area yang dipilih.
3. Teks kandidat opsi yang terlihat dikumpulkan dari DOM.
4. OpenAI Responses API atau Codex bridge memilih satu opsi atau menjawab langsung.
5. Hasil JSON berbentuk:

   ```json
   {
     "answer_type": "option",
     "choice_label": "B",
     "choice_text": "Teks lengkap opsi yang dipilih"
   }
   ```

6. Untuk `answer_type` bernilai `option`, content script mencocokkan
   `choice_text` dengan halaman dan menambahkan marker. Untuk `text`,
   content script menampilkan `choice_text` sebagai jawaban di kanan bawah.

Request langsung ke Responses API menggunakan `store: false`.

## Permission

- `activeTab`: mengakses tab aktif setelah tindakan pengguna.
- `scripting`: memasukkan content script dan CSS saat tab yang sudah terbuka
  belum memuatnya.
- `storage`: menyimpan metode koneksi, konfigurasi, dan salinan context lokal.
- `<all_urls>`: diperlukan Chrome agar pintasan mouse dapat mengambil
  screenshot langsung. Content script didaftarkan untuk halaman HTTP dan HTTPS.

## Struktur file

- `manifest.json`: permission, service worker, dan shortcut.
- `background.js`: capture dan koneksi AI.
- `content.js`, `content.css`: seleksi area, pencocokan, dan marker.
- `options.html`, `options.css`, `options.js`: pengaturan koneksi dan shortcut.
- `popup.html`, `popup.css`, `popup.js`: kontrol toolbar.
- `codex-bridge.js`: bridge loopback menuju Codex CLI.
- `demo.html`: halaman uji lokal.

## Pemeriksaan pengembangan

```powershell
node --check background.js
node --check content.js
node --check options.js
node --check popup.js
node --check codex-bridge.js
Get-Content -Raw manifest.json | ConvertFrom-Json | Out-Null
```

## Troubleshooting

### Uji bridge gagal

- Pastikan terminal `npm run bridge` masih berjalan.
- Pastikan URL di Options persis `http://127.0.0.1:3210`.
- Jalankan `npm run codex:status`.
- Jika belum login, jalankan `npm run codex:login`.
- Jalankan ulang `npm install` jika CLI lokal belum tersedia.

### Marker tidak muncul

- Pastikan area mencakup pertanyaan dan seluruh opsi.
- Pastikan teks opsi terlihat pada halaman.
- Jika memakai Codex CLI, periksa koneksi lewat **Uji bridge** di pengaturan Capti.

### Shortcut tidak bekerja

- Periksa `chrome://extensions/shortcuts`.
- Pastikan shortcut tidak dipakai Chrome atau extension lain.
- Reload extension dan refresh halaman.

Chrome tidak mengizinkan content script pada `chrome://`, Chrome Web Store, dan
halaman terlindungi lainnya.
