<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * PERTEMUAN 12 - Task 01: Add Image Field
 *
 * Menambah kolom "image" pada tabel "programs" yang SUDAH ada.
 * Karena itu memakai Schema::table() (mengubah tabel), bukan Schema::create() (membuat tabel baru).
 * Data program yang sudah ada tidak hilang.
 *
 * Kolom ini TIDAK menyimpan isi gambar. Isinya hanya PATH (alamat) file, contoh:
 *      programs/abc123.jpg
 * File gambar yang sebenarnya disimpan di:  storage/app/public/programs/abc123.jpg
 *
 * nullable() = boleh kosong. Program lama (yang belum punya gambar upload) tetap valid.
 *
 * Dijalankan dengan:  php artisan migrate
 */
return new class extends Migration
{
    // up()   : dijalankan saat  php artisan migrate           -> menambah kolom
    public function up(): void
    {
        Schema::table('programs', function (Blueprint $table) {
            $table->string('image')->nullable();
        });
    }

    // down() : dijalankan saat  php artisan migrate:rollback  -> menghapus kolom itu lagi
    public function down(): void
    {
        Schema::table('programs', function (Blueprint $table) {
            $table->dropColumn('image');
        });
    }
};
