/*
 * PERTEMUAN 13 - CORS & API Integration (frontend)
 *
 * File ini dipakai oleh program-api.html. Alurnya:
 *
 *   Aksi pengguna -> fetch() ke endpoint Laravel -> JSON -> JavaScript membentuk tampilan
 *
 *   Task 01 (CORS)       : diatur di sisi Laravel (config/cors.php). Di sini hanya dibuktikan
 *                          bahwa request lintas origin berhasil tanpa CORS error.
 *   Task 02 (GET)        : muatProgram()  -> GET /api/programs -> gambarDaftar()
 *   Task 03 (CRUD)       : kirimForm()    -> POST / PUT /api/programs
 *                          hapusProgram() -> DELETE /api/programs/{id}
 *   JWT                  : login() -> POST /api/login -> token disimpan -> dikirim di setiap request
 *                          lewat header  Authorization: Bearer <token>
 */

// ---------------------------------------------------------------------------
// 1. PENGATURAN DAN STATE
// ---------------------------------------------------------------------------
var KUNCI_BASE = 'revault_api_base';     // disimpan di localStorage (alamat API)
var KUNCI_TOKEN = 'revault_api_token';   // disimpan di sessionStorage (hilang saat tab ditutup)
var KUNCI_USER = 'revault_api_user';
var BASE_BAWAAN = 'http://127.0.0.1:8000';

var apiBase = BASE_BAWAAN;
var token = '';
var user = null;
var programs = [];

// Akses storage dibungkus try/catch: bisa gagal di mode privat atau jika dinonaktifkan browser
function bacaStorage(area, kunci) { try { return window[area].getItem(kunci); } catch (e) { return null; } }
function tulisStorage(area, kunci, nilai) { try { window[area].setItem(kunci, nilai); } catch (e) { } }
function hapusStorage(area, kunci) { try { window[area].removeItem(kunci); } catch (e) { } }

function $(id) { return document.getElementById(id); }

// Mencegah teks dari API dibaca sebagai HTML (XSS)
function esc(teks) {
  return String(teks == null ? '' : teks).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// ---------------------------------------------------------------------------
// 2. FUNGSI request(): satu pintu untuk semua pemanggilan API
// ---------------------------------------------------------------------------
function ApiError(status, pesan, errors) {
  this.status = status;     // 0 = tidak ada respons sama sekali (server mati / diblokir CORS)
  this.message = pesan;
  this.errors = errors || {};
}

/*
 * opsi.json : objek yang dikirim sebagai JSON  (header Content-Type: application/json)
 * opsi.form : FormData (untuk file). JANGAN set Content-Type sendiri: browser mengisinya
 *             otomatis lengkap dengan boundary multipart.
 */
async function request(method, path, opsi) {
  opsi = opsi || {};
  var url = apiBase.replace(/\/+$/, '') + path;
  var headers = { 'Accept': 'application/json' };
  var init = { method: method, headers: headers };

  if (token) headers['Authorization'] = 'Bearer ' + token;      // JWT
  if (opsi.form) {
    init.body = opsi.form;
  } else if (opsi.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opsi.json);
  }

  var mulai = Date.now();
  var res;
  try {
    res = await fetch(url, init);
  } catch (e) {
    // fetch hanya gagal (reject) jika tidak ada respons yang boleh dibaca:
    // server mati, alamat salah, atau browser memblokir karena CORS.
    catatLog(method, path, 'GAGAL', Date.now() - mulai);
    throw new ApiError(0,
      'Tidak dapat terhubung ke API (' + apiBase + '). Kemungkinan: server Laravel belum jalan, alamat API salah, ' +
      'atau diblokir CORS. Buka Console (F12) untuk melihat pesan dari browser.');
  }
  catatLog(method, path, res.status, Date.now() - mulai);

  // Respons dibaca sebagai JSON; jika bukan JSON (misalnya halaman error HTML), body = null
  var body = null;
  try { body = await res.json(); } catch (e) { body = null; }

  if (!res.ok) {
    if (res.status === 401 && path !== '/api/login') {
      keluar('Sesi berakhir atau token tidak valid. Silakan login lagi.');
    }
    throw new ApiError(res.status,
      (body && body.message) || ('Permintaan gagal (HTTP ' + res.status + ').'),
      (body && body.errors) || {});
  }
  return body;
}

// ---------------------------------------------------------------------------
// 3. NOTIFIKASI DAN LOG
// ---------------------------------------------------------------------------
var timerToast = null;
function notif(teks, sukses) {
  var t = $('toast');
  t.textContent = teks;
  t.className = 'fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl px-5 py-3 text-sm font-bold shadow-xl ' +
    (sukses ? 'bg-forest text-white' : 'bg-red-700 text-white');
  clearTimeout(timerToast);
  timerToast = setTimeout(function () { t.classList.add('hidden'); }, 4000);
}

function catatLog(method, path, status, ms) {
  var ul = $('logReq');
  if (ul.firstElementChild && ul.firstElementChild.dataset.kosong) ul.innerHTML = '';
  var baik = typeof status === 'number' && status < 400;
  var li = document.createElement('li');
  li.className = baik ? 'text-forest' : 'text-red-700';
  li.textContent = method + ' ' + path + '  ->  ' + status + '  (' + ms + ' ms)';
  ul.insertBefore(li, ul.firstChild);
  while (ul.children.length > 10) ul.removeChild(ul.lastChild);
}

// ---------------------------------------------------------------------------
// 4. KONEKSI API DAN INFORMASI ORIGIN (Task 01)
// ---------------------------------------------------------------------------
function tampilkanOrigin() {
  var asal = location.protocol === 'file:' ? '(file:// — tidak punya origin)' : location.origin;
  var origApi;
  try { origApi = new URL(apiBase).origin; } catch (e) { origApi = '(alamat tidak valid)'; }

  $('origHalaman').textContent = asal;
  $('origApi').textContent = origApi;

  var hasil = $('hasilOrigin');
  if (location.protocol === 'file:') {
    hasil.textContent = 'Buka halaman ini lewat Live Server atau server lokal, bukan klik dua kali file-nya. Origin "file://" tidak bisa diizinkan CORS.';
    hasil.className = 'text-red-700 font-bold';
  } else if (asal === origApi) {
    hasil.textContent = 'Same-origin: CORS tidak diperlukan.';
    hasil.className = 'text-forest font-bold';
  } else {
    hasil.textContent = 'Cross-origin: Laravel harus mengizinkan origin halaman ini (config/cors.php).';
    hasil.className = 'text-amber-800 font-bold';
  }
}

function simpanBase() {
  var nilai = $('apiBase').value.trim().replace(/\/+$/, '');
  try { new URL(nilai); } catch (e) { notif('Alamat API tidak valid. Contoh: http://127.0.0.1:8000', false); return; }
  apiBase = nilai;
  tulisStorage('localStorage', KUNCI_BASE, apiBase);
  tampilkanOrigin();
  notif('Alamat API disimpan.', true);
  if (token) muatProgram();
}

// ---------------------------------------------------------------------------
// 5. LOGIN JWT
// ---------------------------------------------------------------------------
async function login(e) {
  e.preventDefault();
  var pesan = $('pesanLogin');
  pesan.textContent = '';
  var btn = $('btnLogin');
  btn.disabled = true; btn.textContent = 'Masuk...';
  try {
    var hasil = await request('POST', '/api/login', {
      json: { email: $('lEmail').value.trim(), password: $('lPassword').value }
    });
    token = hasil.access_token;
    user = hasil.user;
    tulisStorage('sessionStorage', KUNCI_TOKEN, token);
    tulisStorage('sessionStorage', KUNCI_USER, JSON.stringify(user));
    tampilkanPanel();
    notif('Login berhasil.', true);
    muatProgram();
  } catch (err) {
    var detail = err.errors && Object.keys(err.errors).length
      ? ' ' + Object.keys(err.errors).map(function (k) { return err.errors[k][0]; }).join(' ')
      : '';
    pesan.textContent = err.message + detail;
  } finally {
    btn.disabled = false; btn.textContent = 'Login';
  }
}

function keluar(pesan) {
  token = ''; user = null; programs = [];
  hapusStorage('sessionStorage', KUNCI_TOKEN);
  hapusStorage('sessionStorage', KUNCI_USER);
  tampilkanPanel();
  $('pesanLogin').textContent = pesan || '';
  if ($('dlgForm').open) $('dlgForm').close();
}

function tampilkanPanel() {
  var masuk = !!token;
  $('panelLogin').classList.toggle('hidden', masuk);
  $('panelApp').classList.toggle('hidden', !masuk);
  $('infoUser').textContent = masuk && user ? 'Login sebagai ' + user.name + ' (' + user.email + ')' : '';
}

// ---------------------------------------------------------------------------
// 6. READ: GET /api/programs (Task 02)
// ---------------------------------------------------------------------------
async function muatProgram() {
  var status = $('statusDaftar');
  status.classList.remove('hidden');
  status.textContent = 'Memuat data program dari API...';
  $('daftar').innerHTML = '';
  try {
    var hasil = await request('GET', '/api/programs');
    programs = hasil.data || [];                       // bentuk respons: { "data": [ ... ] }
    gambarDaftar();
  } catch (err) {
    if (err.status === 401) return;                    // sudah dialihkan ke form login
    status.textContent = 'Gagal memuat data: ' + err.message;
  }
}

var LABEL_STATUS = {
  selesai: ['Selesai', 'bg-forest-soft text-forest', 'bg-forest'],
  berjalan: ['Berjalan', 'bg-sun/25 text-amber-900', 'bg-sun'],
  segera: ['Segera', 'bg-ink/10 text-ink', 'bg-ink/20']
};

function hitungPersen(p) {
  if (typeof p.persen === 'number') return p.persen;
  return p.target > 0 ? Math.min(100, Math.round(p.tercapai / p.target * 100)) : 0;
}

// Membentuk kartu program secara dinamis dari data JSON (bukan data yang ditulis manual di HTML)
function gambarDaftar() {
  var daftar = $('daftar');
  var status = $('statusDaftar');
  $('jumlah').textContent = '(' + programs.length + ')';

  if (programs.length === 0) {
    daftar.innerHTML = '';
    status.classList.remove('hidden');
    status.textContent = 'Belum ada program. Klik "+ Tambah Program" untuk membuat yang pertama.';
    return;
  }
  status.classList.add('hidden');

  daftar.innerHTML = programs.map(function (p) {
    var persen = hitungPersen(p);
    var st = LABEL_STATUS[p.status] || LABEL_STATUS.segera;
    // Gambar upload (Pertemuan 12) diutamakan; program lama memakai foto dari folder Assets
    var src = p.image_url || p.foto || '';
    var gambar = src
      ? '<img src="' + esc(src) + '" alt="' + esc(p.nama) + '" class="h-40 w-full object-cover bg-mist" loading="lazy">'
      : '<div class="flex h-40 w-full items-center justify-center bg-forest-soft font-display text-5xl font-bold text-forest/40">' + esc((p.nama || '?').charAt(0).toUpperCase()) + '</div>';

    return '' +
      '<article class="flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm" data-id="' + esc(p.id) + '">' +
      gambar +
      '<div class="flex flex-1 flex-col p-5">' +
      '<div class="flex items-center justify-between gap-2">' +
      '<span class="rounded-full bg-forest-soft px-3 py-1 text-xs font-bold text-forest">' + esc(p.kategori) + '</span>' +
      '<span class="rounded-full px-3 py-1 text-xs font-bold ' + st[1] + '">' + st[0] + '</span>' +
      '</div>' +
      '<h3 class="mt-3 font-display text-xl font-bold text-forest">' + esc(p.nama) + '</h3>' +
      '<p class="mt-1 text-sm text-ink/70">' + esc(p.deskripsi) + '</p>' +
      '<p class="mt-2 text-xs text-ink/60">Lokasi: ' + esc(p.lokasi) + '</p>' +
      '<div class="mt-3" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + persen + '" aria-label="Progres ' + esc(p.nama) + '">' +
      '<div class="h-2 w-full overflow-hidden rounded-full bg-mist"><div class="h-2 rounded-full ' + st[2] + '" style="width:' + persen + '%"></div></div>' +
      '<p class="mt-1 text-xs text-ink/60">' + esc(p.tercapai) + ' dari ' + esc(p.target) + ' (' + persen + '%)</p>' +
      '</div>' +
      '<div class="mt-auto flex gap-2 pt-4">' +
      '<button type="button" data-aksi="edit" class="focus-ring flex-1 rounded-xl border border-forest/20 px-3 py-2 text-sm font-bold text-forest hover:bg-forest-soft">Edit</button>' +
      '<button type="button" data-aksi="hapus" class="focus-ring flex-1 rounded-xl bg-red-700 px-3 py-2 text-sm font-bold text-white hover:bg-red-800">Hapus</button>' +
      '</div>' +
      '</div>' +
      '</article>';
  }).join('');
}

// ---------------------------------------------------------------------------
// 7. CREATE dan UPDATE: POST / PUT /api/programs (Task 03)
// ---------------------------------------------------------------------------
function bersihkanError() {
  $('pesanForm').textContent = '';
  document.querySelectorAll('[data-err]').forEach(function (el) { el.textContent = ''; });
}

function bukaForm(program) {
  bersihkanError();
  $('formProgram').reset();
  $('fPreview').classList.add('hidden');
  $('fPreview').removeAttribute('src');

  if (program) {
    $('judulForm').textContent = 'Edit Program';
    $('fId').value = program.id;
    $('fNama').value = program.nama;
    $('fDeskripsi').value = program.deskripsi;
    $('fKategori').value = program.kategori;
    $('fLokasi').value = program.lokasi;
    $('fTarget').value = program.target;
    $('fTercapai').value = program.tercapai;
    if (program.image_url) {
      $('fPreview').src = program.image_url;
      $('fPreview').classList.remove('hidden');
    }
  } else {
    $('judulForm').textContent = 'Tambah Program';
    $('fId').value = '';
  }
  $('dlgForm').showModal();
  $('fNama').focus();
}

// Menampilkan pesan error validasi (HTTP 422) tepat di bawah field yang salah
function tampilkanError(err) {
  $('pesanForm').textContent = err.message;
  Object.keys(err.errors || {}).forEach(function (nama) {
    var el = document.querySelector('[data-err="' + nama + '"]');
    if (el) el.textContent = err.errors[nama][0];
  });
  if (err.errors && Object.keys(err.errors).length) $('pesanForm').textContent = 'Data belum valid. Periksa isian di bawah.';
}

async function kirimForm(e) {
  e.preventDefault();
  bersihkanError();

  var id = $('fId').value;
  var data = {
    nama: $('fNama').value.trim(),
    deskripsi: $('fDeskripsi').value.trim(),
    kategori: $('fKategori').value,
    lokasi: $('fLokasi').value.trim(),
    target: $('fTarget').value === '' ? 0 : Number($('fTarget').value),
    tercapai: $('fTercapai').value === '' ? 0 : Number($('fTercapai').value)
  };
  var file = $('fImage').files[0];

  var btn = $('btnKirim');
  btn.disabled = true; btn.textContent = 'Menyimpan...';
  try {
    if (!id) {
      // CREATE
      if (file) {
        await request('POST', '/api/programs', { form: buatFormData(data, file) });          // dengan gambar: FormData
      } else {
        await request('POST', '/api/programs', { json: data });                              // tanpa gambar: JSON
      }
      notif('Program berhasil ditambahkan.', true);
    } else {
      // UPDATE
      if (file) {
        // PHP tidak membaca form-data pada method PUT, jadi dikirim sebagai POST + field _method=PUT
        var form = buatFormData(data, file);
        form.append('_method', 'PUT');
        await request('POST', '/api/programs/' + id, { form: form });
      } else {
        await request('PUT', '/api/programs/' + id, { json: data });
      }
      notif('Program berhasil diperbarui.', true);
    }
    $('dlgForm').close();
    muatProgram();                                     // ambil data terbaru dari server
  } catch (err) {
    if (err.status !== 401) tampilkanError(err);
  } finally {
    btn.disabled = false; btn.textContent = 'Simpan';
  }
}

// FormData: field teks dan file dikirim dalam satu request (multipart/form-data)
function buatFormData(data, file) {
  var form = new FormData();
  Object.keys(data).forEach(function (k) { form.append(k, data[k]); });
  form.append('image', file);          // nama field "image" sama dengan $request->file('image') di Laravel
  return form;
}

// ---------------------------------------------------------------------------
// 8. DELETE: DELETE /api/programs/{id} (Task 03)
// ---------------------------------------------------------------------------
async function hapusProgram(id) {
  var p = programs.find(function (x) { return String(x.id) === String(id); });
  if (!p) return;
  if (!window.confirm('Hapus program "' + p.nama + '"? Tindakan ini tidak bisa dibatalkan.')) return;
  try {
    await request('DELETE', '/api/programs/' + id);
    notif('Program "' + p.nama + '" dihapus.', true);
    muatProgram();
  } catch (err) {
    if (err.status !== 401) notif(err.message, false);
  }
}

// ---------------------------------------------------------------------------
// 9. EVENT DAN INISIALISASI
// ---------------------------------------------------------------------------
function init() {
  apiBase = bacaStorage('localStorage', KUNCI_BASE) || BASE_BAWAAN;
  $('apiBase').value = apiBase;
  tampilkanOrigin();

  token = bacaStorage('sessionStorage', KUNCI_TOKEN) || '';
  try { user = JSON.parse(bacaStorage('sessionStorage', KUNCI_USER) || 'null'); } catch (e) { user = null; }
  tampilkanPanel();
  if (token) muatProgram();

  $('btnSimpanBase').addEventListener('click', simpanBase);
  $('formLogin').addEventListener('submit', login);
  $('btnLogout').addEventListener('click', function () { keluar('Anda sudah logout.'); });
  $('btnMuat').addEventListener('click', muatProgram);
  $('btnTambah').addEventListener('click', function () { bukaForm(null); });
  $('btnBatal').addEventListener('click', function () { $('dlgForm').close(); });
  $('formProgram').addEventListener('submit', kirimForm);
  $('btnBersihLog').addEventListener('click', function () {
    $('logReq').innerHTML = '<li class="text-ink/50" data-kosong="1">Belum ada request.</li>';
  });
  $('logReq').firstElementChild.dataset.kosong = '1';

  // Satu listener untuk semua tombol Edit / Hapus pada kartu (event delegation)
  $('daftar').addEventListener('click', function (e) {
    var tombol = e.target.closest('button[data-aksi]');
    if (!tombol) return;
    var id = tombol.closest('article').dataset.id;
    if (tombol.dataset.aksi === 'hapus') {
      hapusProgram(id);
    } else {
      var p = programs.find(function (x) { return String(x.id) === String(id); });
      if (p) bukaForm(p);
    }
  });

  // Pratinjau gambar yang dipilih (hanya di browser, belum dikirim ke server)
  $('fImage').addEventListener('change', function () {
    var f = $('fImage').files[0];
    if (f && f.type.indexOf('image/') === 0) {
      $('fPreview').src = URL.createObjectURL(f);
      $('fPreview').classList.remove('hidden');
    }
  });
}

init();
