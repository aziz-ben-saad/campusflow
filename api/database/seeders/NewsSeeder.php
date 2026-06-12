<?php

namespace Database\Seeders;

use App\Models\News;
use App\Models\User;
use Illuminate\Database\Seeder;

class NewsSeeder extends Seeder
{
    public function run(): void
    {
        // Pick the first admin/agent we find as default author.
        $author = User::role(['admin', 'agent'])->orderBy('id')->first()
            ?? User::query()->orderBy('id')->first();

        if ($author === null) {
            return;
        }

        $items = [
            [
                'title' => 'Reprise des cours après les vacances de printemps',
                'excerpt' => "Les cours reprennent normalement le lundi 5 mai. Pensez à consulter votre emploi du temps mis à jour.",
                'body' => "Chers étudiants,\n\nLes cours reprennent ce lundi 5 mai 2026. L'emploi du temps a été mis à jour pour intégrer les changements de salles communiqués par le département. Merci de vous référer à votre planning sur la plateforme.\n\nLa scolarité.",
                'published_at' => now()->subDays(3),
            ],
            [
                'title' => 'Journée portes ouvertes le 15 mai',
                'excerpt' => "L'université ouvre ses portes au public. Volontaires recherchés parmi les étudiants.",
                'body' => "L'université organise sa Journée Portes Ouvertes le samedi 15 mai 2026 de 9h à 17h.\n\nNous recherchons des étudiants volontaires pour accompagner les visiteurs et présenter les filières. Inscription auprès du bureau des étudiants.",
                'published_at' => now()->subDay(),
            ],
            [
                'title' => 'Nouvelle salle informatique inaugurée',
                'excerpt' => "La salle TP-12 a été équipée de 30 nouveaux postes et est désormais accessible.",
                'body' => "La salle TP-12 a été entièrement rénovée et équipée de 30 postes de travail récents. Elle est désormais accessible aux étudiants en libre-service de 8h à 18h en semaine.",
                'published_at' => now()->subHours(6),
            ],
        ];

        foreach ($items as $data) {
            News::firstOrCreate(
                ['title' => $data['title']],
                [...$data, 'author_id' => $author->id],
            );
        }
    }
}
