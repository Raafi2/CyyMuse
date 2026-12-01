<?php

namespace Database\Seeders;

use App\Models\Room;
use App\Models\TaskTemplate;
use Illuminate\Database\Seeder;

class CyyMuseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Ruang Utama (General Hub)
        Room::firstOrCreate(
            ['kind' => 'utama'],
            ['title' => 'Ruang Utama Kantor']
        );

        // 2. Default Task Templates
        $templates = [
            [
                'name' => 'Riset Pasar & Kompetitor',
                'brief' => 'Lakukan riset mendalam mengenai topik target, analisis poin plus-minus kompetitor, dan sajikan ringkasan eksekutif.',
                'kind' => 'riset',
                'mode' => 'ditugaskan',
            ],
            [
                'name' => 'Pembuatan Draf Konten & Copywriting',
                'brief' => 'Tulis konten artikel atau postingan media sosial profesional berdasarkan brief yang diberikan, lengkap dengan hook dan CTA.',
                'kind' => 'chat',
                'mode' => 'ditugaskan',
            ],
            [
                'name' => 'Ekstraksi & Analisis Dokumen',
                'brief' => 'Ekstrak data penting dari lampiran teks/dokumen, kelompokkan dalam tabel terstruktur, dan temukan insight utama.',
                'kind' => 'dokumen',
                'mode' => 'claim',
            ],
            [
                'name' => 'Automasi Pengumpulan Data Web (Browser)',
                'brief' => 'Gunakan browser cloud untuk mengunjungi situs target, periksa status informasi terkini, dan catat temuan ke laporan.',
                'kind' => 'browser',
                'mode' => 'ditugaskan',
            ],
            [
                'name' => 'Brainstorming Ide Tim (All-Hands)',
                'brief' => 'Semua Muse aktif memberikan masukan dan ide segar terkait topik yang ditentukan, lalu Manager menyusun sintesisnya.',
                'kind' => 'chat',
                'mode' => 'semua',
            ],
        ];

        foreach ($templates as $tmpl) {
            TaskTemplate::firstOrCreate(
                ['name' => $tmpl['name']],
                $tmpl
            );
        }
    }
}
