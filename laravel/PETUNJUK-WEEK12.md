# Petunjuk Pertemuan 12 — File Storage & File Upload (Revault)

Tambahan ini dipasang di atas folder `laravel/` yang sudah berjalan sampai Week 11.
Tidak ada file baru di luar folder `laravel/`, dan website statis Revault tidak berubah.

Alur fitur:

```
Form (pilih file) -> Request -> Controller -> validate (required|image|max:2048)
  -> store('programs','public') -> file di storage/app/public/programs/xxx.jpg
  -> path "programs/xxx.jpg" disimpan di kolom image (database)
  -> View: asset('storage/' . $program->image) -> /storage/programs/xxx.jpg -> tampil di browser
```

---

## A. Langkah pemasangan

Jalankan semuanya dari folder `laravel`:

```powershell
cd "D:\Semester 5\Pemrograman Web\revault\laravel"
```

**1. Salin file Week 12.** Ekstrak `week12-upload.zip`, lalu salin isi foldernya (`app`, `database`, `resources`, `postman`) ke folder `laravel`, pilih **Replace the files in the destination** (sama seperti Week 11).

Cek:

```powershell
dir database\migrations\2026_12_05_000001_add_image_to_programs_table.php
```

**2. Jalankan migration** (menambah kolom `image`; data program lama tidak hilang):

```powershell
php artisan migrate
```

Harus muncul `2026_12_05_000001_add_image_to_programs_table ... DONE`.

**3. Buat symbolic link storage** (agar file di `storage/app/public` bisa dibuka lewat URL `/storage/...`):

```powershell
php artisan storage:link
```

Harus muncul `The [public/storage] link has been connected to [storage/app/public]`.

Jika di Windows muncul error `symlink(): Cannot create symlink` (kode 1314), pilih salah satu:
- buka PowerShell sebagai **Administrator**, lalu ulangi perintah di atas; atau
- tanpa admin, buat "junction" dengan perintah ini (dari folder `laravel`):
  ```powershell
  cmd /c mklink /J public\storage storage\app\public
  ```
  Jika muncul `Cannot create a file when that file already exists`, folder `public\storage` sudah ada. Hapus dulu dengan `rmdir public\storage`, lalu ulangi.

**4. Jalankan server:**

```powershell
php artisan serve
```

(Jika port 8000 ditolak: `php artisan serve --port=9001`.)

**5. Pastikan ekstensi `fileinfo` aktif** (dipakai aturan `image` untuk membaca jenis file). Cek dengan `php -m | findstr fileinfo`. Jika kosong, aktifkan `extension=fileinfo` di `php.ini`. Pada setup Anda sebelumnya ini sudah diaktifkan.

---

## B. Peta file (apa yang ditambah/diubah)

| File | Task | Isi perubahan |
|---|---|---|
| `database/migrations/2026_12_05_000001_add_image_to_programs_table.php` | 01 | **Baru.** `Schema::table` menambah kolom `image` (string, nullable). |
| `app/Models/Program.php` | 01 | `image` masuk `$fillable`; accessor `image_url`; `image_url` ikut di JSON. |
| `app/Support/AturanProgram.php` | 03 | Aturan `image`: `required` (form tambah) atau `nullable`, plus `image`, `max:2048`; pesan error bahasa Indonesia. |
| `app/Http/Controllers/ProgramController.php` | 02, 03 | `store`: validasi, `store('programs','public')`, simpan path. `update`: ganti gambar jika ada file baru, hapus file lama. `destroy`: hapus file. |
| `app/Http/Controllers/Api/ProgramController.php` | 02, 03 | Sama untuk REST API (form-data). Gambar opsional agar request JSON lama tetap jalan. |
| `resources/views/program/form.blade.php` | 02, 03 | `enctype="multipart/form-data"`, input file `image`, pesan error, pratinjau gambar. |
| `resources/views/program/index.blade.php` | 04 | Menampilkan `asset('storage/' . $program->image)`; program lama tetap memakai `foto`. |
| `postman/Revault-Program-API-Upload.postman_collection.json` | 02, 03 | Uji upload lewat API. |

Yang **tidak** diubah: `routes/web.php`, `routes/api.php` (JWT Week 11), migration lama, seeder, `AuthController`, `JwtMiddleware`.

---

## C. Penjelasan tiap task

### Task 01 — Add Image Field
Migration baru memakai `Schema::table()` karena tabel `programs` sudah ada (kalau `Schema::create()` akan error "table already exists"). Kolom `image` bertipe `string` dan `nullable()` agar program lama yang belum punya gambar tetap valid. Kolom ini hanya menyimpan **path** (`programs/abc123.jpg`), bukan isi gambar. Pada model, `image` ditambahkan ke `$fillable`; tanpa itu `Program::create()` mengabaikan kolom tersebut (mass assignment protection).

### Task 02 — Build File Upload
- Form: `enctype="multipart/form-data"` dan `<input type="file" name="image">`.
- Controller: `$request->file('image')` mengambil file dari input bernama `image`; `->store('programs', 'public')` menyimpan ke `storage/app/public/programs/` dengan nama acak dan **mengembalikan path**; path itu disimpan ke kolom `image`.
- `unset($data['image'])` dilakukan dulu karena hasil `validate()` berisi object file, sedangkan yang boleh masuk database hanya path (teks).

### Task 03 — File Validation
`'image' => 'required|image|max:2048'`: file wajib ada, harus gambar, maksimal 2048 KB. Pada form **tambah**, `required` dipakai (sesuai materi). Pada form **edit** dan **API**, `nullable` dipakai supaya mengedit tanpa mengganti gambar dan request JSON lama tetap berfungsi. Validasi berjalan **sebelum** file disimpan; jika gagal, Laravel kembali ke form dengan pesan error dan file tidak tersimpan.

Catatan: PHP bawaan membatasi upload 2 MB (`upload_max_filesize=2M`). File sedikit di atas 2 MB bisa ditolak oleh PHP lebih dulu; aplikasi tetap menampilkan pesan "Gambar gagal diunggah... maksimal 2 MB", jadi hasilnya sama-sama ditolak.

### Task 04 — Display Uploaded Image
Dari database diambil path `programs/abc123.jpg`, lalu di Blade dibentuk URL `asset('storage/' . $program->image)` = `/storage/programs/abc123.jpg`. URL ini bisa dibuka karena `php artisan storage:link` membuat `public/storage` yang menunjuk ke `storage/app/public`.

---

## D. Urutan demo (end-to-end)

1. Buka `http://127.0.0.1:8000/program` (daftar awal; program lama tampil dengan foto dari `Assets`).
2. Klik **+ Tambah Program**. Klik **Simpan** tanpa memilih file -> muncul **"Gambar program wajib diunggah."** (validasi `required`).
3. Pilih file **PDF** -> **"File harus berupa gambar..."** (validasi `image`).
4. Pilih gambar **lebih dari 2 MB** -> **"Ukuran gambar maksimal 2048 KB..."** (validasi `max`).
5. Pilih gambar valid (di bawah 2 MB), isi data lain, **Simpan** -> kembali ke daftar, gambar baru tampil di baris program.
6. Buktikan file benar-benar di storage: buka folder `laravel\storage\app\public\programs` (file bernama acak ada di sana).
7. Buktikan path di database: buka `http://127.0.0.1:8000/uji-eloquent` atau (dengan token) `GET /api/programs`; kolom `image` berisi `programs/....jpg`, bukan isi gambar.
8. Klik **Edit**: tanpa memilih file lalu **Update** -> gambar lama tetap. Pilih gambar lain lalu **Update** -> gambar berganti, file lama terhapus dari folder.
9. Tunjukkan CRUD lama tetap jalan: edit teks, hapus program (konfirmasi), API Week 11 (login + token) di Postman.
10. Postman: impor `Revault-Program-API-Upload.postman_collection.json`, jalankan A1, lalu D1 sampai D6 (di D1/D2/D3/D5 pilih file pada kolom `image` di tab Body > form-data).

---

## E. Jawaban 10 pertanyaan review (untuk video / presentasi)

1. **Apa itu file upload?** Proses mengirim file dari client (browser) ke server melalui request.
2. **Fungsi file storage?** Mengelola lokasi dan penyimpanan file fisik di server.
3. **Bagaimana Laravel menerima file?** Lewat HTTP request (multipart/form-data); di controller diakses dengan `$request`.
4. **Fungsi `file()`?** Mengambil file dari input request, misalnya `$request->file('image')`.
5. **Fungsi `store()`?** Menyimpan file ke disk tertentu dan mengembalikan path-nya.
6. **Mengapa file divalidasi?** Memastikan file ada, jenisnya sesuai, dan ukurannya tidak melebihi batas; melindungi aplikasi dan storage.
7. **Fungsi rule `image`?** Memastikan file yang dikirim dikenali sebagai gambar.
8. **Fungsi `max:2048`?** Membatasi ukuran file maksimal 2048 KB.
9. **Mengapa file tidak disimpan di database?** File fisik cukup di storage; database menyimpan metadata dan path. Menyimpan isi file membuat database besar dan lambat.
10. **Hubungan path dan storage?** Path adalah referensi lokasi file di dalam storage disk; aplikasi memakainya untuk menemukan file.

---

## F. Checklist (sesuai materi)

- [ ] Migration `image` tersedia (`php artisan migrate` sukses)
- [ ] Form menerima input file
- [ ] File divalidasi (tanpa file, bukan gambar, > 2048 KB ditolak)
- [ ] File tersimpan di `storage/app/public/programs`
- [ ] Path tersimpan di database (kolom `image`)
- [ ] Image tampil di halaman program
- [ ] CRUD lama tetap berjalan
- [ ] Commit dan push dilakukan

---

## G. Git

Dari folder utama project:

```powershell
cd "D:\Semester 5\Pemrograman Web\revault"
git pull --rebase origin main
git status
git add .
git commit -m "Pertemuan 12: file upload dan file storage (gambar program)"
git push origin main
```

Jalankan `git pull --rebase origin main` **lebih dulu** agar tidak ditolak karena ada commit teman. Jangan pakai `--force`.

Gambar hasil upload (`storage/app/public/programs/*`) dan link `public/storage` **tidak ikut** ke Git (dikecualikan `.gitignore` Laravel). Itu normal: orang lain yang menjalankan project perlu `php artisan storage:link` dan mengunggah gambarnya sendiri.

---

## H. Masalah umum

| Gejala | Penyebab / solusi |
|---|---|
| Gambar tidak tampil (ikon rusak) padahal data tersimpan | Belum `php artisan storage:link`, atau `public/storage` belum ada. Cek `dir public` apakah ada `storage`. |
| Pilih file tetapi validasi bilang "wajib diunggah" | Form tanpa `enctype="multipart/form-data"` (form.blade.php belum tertimpa) atau file melebihi batas PHP. |
| `Unknown column 'image'` / `no such column: image` | Migration belum dijalankan: `php artisan migrate`. |
| Gambar baru terunggah tetapi `image` kosong di database | `form.blade.php`/`Program.php` lama masih terpakai; cek `image` ada di `$fillable`. |
| `The "fileinfo" extension` / validasi `image` error | Aktifkan `extension=fileinfo` di `php.ini`, lalu jalankan ulang `php artisan serve`. |
| Gambar 2-3 MB selalu ditolak | Batas PHP `upload_max_filesize=2M`. Memang batas materi 2048 KB, jadi sesuai. |
| Postman: PUT dengan form-data tidak membaca field | PHP tidak membaca form-data pada PUT. Pakai **POST** dengan field `_method` = `PUT` (request D5). |
| 401 di Postman | Jalankan A1 (login) dulu, atau token kedaluwarsa. |
