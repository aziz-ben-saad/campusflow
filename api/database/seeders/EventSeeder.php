<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class EventSeeder extends Seeder
{
    public function run(): void
    {
        $author = User::role(['admin', 'agent'])->orderBy('id')->first()
            ?? User::query()->orderBy('id')->first();

        if ($author === null) {
            return;
        }

        $items = [
            [
                'title' => 'Journée Portes Ouvertes 2026',
                'description' => "Présentation des filières, démos étudiantes et visite du campus.\n\nVenez en famille — accueil dès 9h.",
                'location' => 'Amphi A + Patio',
                'starts_at' => Carbon::parse('2026-05-15 09:00:00'),
                'ends_at' => Carbon::parse('2026-05-15 17:00:00'),
                'capacity' => 100,
                'published_at' => now()->subDays(2),
                'cancelled_at' => null,
            ],
            [
                'title' => 'Conférence : Intelligence Artificielle et emploi',
                'description' => 'Conférence-débat avec un panel de chercheurs et industriels.',
                'location' => 'Amphi B',
                'starts_at' => Carbon::parse('2026-06-05 14:00:00'),
                'ends_at' => Carbon::parse('2026-06-05 16:30:00'),
                'capacity' => 80,
                'published_at' => null, // draft
                'cancelled_at' => null,
            ],
            [
                'title' => 'Tournoi de football inter-promo',
                'description' => 'Tournoi annuel — équipes par filière.',
                'location' => 'Stade municipal',
                'starts_at' => Carbon::parse('2026-04-20 14:00:00'),
                'ends_at' => Carbon::parse('2026-04-20 18:00:00'),
                'capacity' => 60,
                'published_at' => now()->subDays(15),
                'cancelled_at' => now()->subDays(3), // cancelled
            ],
        ];

        foreach ($items as $data) {
            Event::firstOrCreate(
                ['title' => $data['title']],
                [...$data, 'created_by' => $author->id],
            );
        }

        // Pre-register the 3 demo students to the JPO so the events page shows real data on first login.
        $jpo = Event::where('title', 'Journée Portes Ouvertes 2026')->first();
        if ($jpo) {
            Student::query()->limit(3)->get()->each(function (Student $student) use ($jpo) {
                EventRegistration::firstOrCreate(
                    [
                        'event_id' => $jpo->id,
                        'student_id' => $student->id,
                        'status' => 'active',
                    ],
                    ['registered_at' => now()->subDays(1)],
                );
            });
        }
    }
}
