<?php

/*
 * PERTEMUAN 13 - Task 01: Configure CORS
 *
 * CORS (Cross-Origin Resource Sharing) = aturan BROWSER yang menentukan apakah JavaScript
 * di satu origin boleh membaca respons dari origin lain.
 *
 *   Origin = protocol + host + port.
 *   Frontend  http://127.0.0.1:5500   (Live Server)
 *   Laravel   http://127.0.0.1:8000   (php artisan serve)
 *   -> port berbeda = origin berbeda = CROSS-ORIGIN, sehingga server (Laravel) harus
 *      mengirim header  Access-Control-Allow-Origin  yang cocok dengan origin frontend.
 *
 * Laravel mengirim header itu lewat middleware bawaan (HandleCors), yang membaca file ini.
 * Browser juga mengirim "preflight" (request OPTIONS) sebelum request yang memakai header
 * Authorization atau Content-Type: application/json; middleware yang sama menjawabnya.
 *
 * CORS BUKAN autentikasi dan bukan firewall. Endpoint yang dilindungi tetap diperiksa oleh
 * JwtMiddleware (Pertemuan 11). CORS hanya mengatur apa yang boleh dibaca browser.
 *
 * Setelah mengubah file ini, jalankan:  php artisan config:clear
 * (lalu restart php artisan serve jika perlu)
 */

return [

    // Hanya route yang awalannya cocok yang diberi header CORS. Route API berawalan "api/".
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    // Method HTTP yang diizinkan: GET, POST, PUT, DELETE, OPTIONS, ...
    'allowed_methods' => ['*'],

    // ORIGIN frontend yang boleh membaca respons API.
    // "localhost" dan "127.0.0.1" dianggap berbeda oleh browser, jadi keduanya ditulis.
    'allowed_origins' => [
        'http://localhost:3000',     // contoh dari materi
        'http://127.0.0.1:3000',
        'http://127.0.0.1:5500',     // Live Server VS Code
        'http://localhost:5500',
        'http://localhost:9000',     // php -S localhost:9000 (server bawaan PHP)
        'http://127.0.0.1:9000',
    ],

    'allowed_origins_patterns' => [],

    // Header yang boleh dikirim browser, misalnya Authorization dan Content-Type
    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    // Berapa detik browser boleh menyimpan hasil preflight (0 = tidak disimpan)
    'max_age' => 0,

    // false: tidak memakai cookie. JWT dikirim lewat header Authorization: Bearer
    'supports_credentials' => false,

];
