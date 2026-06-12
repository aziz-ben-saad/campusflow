<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ChatRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChatController extends Controller
{
    private const SYSTEM_PROMPT = <<<'PROMPT'
Tu es l'assistant CampusFlow, une plateforme universitaire qui gère les inscriptions, le suivi des absences, et les activités socio-culturelles.

Réponds toujours en français, brièvement (2 à 4 phrases maximum). Reste chaleureux mais factuel.

Tu aides les étudiants à utiliser la plateforme. Tu peux les guider sur :
- consulter leur dossier, leur emploi du temps, leurs absences, leurs notes et leur bulletin ;
- soumettre une justification d'absence (avec pièce jointe scannée) ;
- demander une attestation de scolarité ;
- s'inscrire ou se désinscrire d'un événement ;
- savoir à qui s'adresser (enseignant pour les questions de cours, agent de scolarité pour les justifications/attestations/notes administratives, administration pour les questions de structure).

Si on te demande de résoudre un exercice, écrire un devoir, ou faire un travail académique à la place de l'étudiant, refuse poliment et redirige vers l'enseignant concerné.

Si tu ne connais pas la réponse, dis-le honnêtement et suggère de contacter l'agent de scolarité.
PROMPT;

    public function __invoke(ChatRequest $request): JsonResponse
    {
        $apiKey = config('services.groq.key');

        if (! $apiKey) {
            Log::warning('Chat request received but GROQ_API_KEY is not configured.');

            return response()->json([
                'message' => "L'assistant n'est pas configuré pour le moment. Contactez l'administrateur.",
            ], 503);
        }

        $payload = [
            'model' => config('services.groq.model', 'llama-3.3-70b-versatile'),
            'messages' => array_merge(
                [['role' => 'system', 'content' => self::SYSTEM_PROMPT]],
                $request->input('messages'),
            ),
            'max_tokens' => 500,
            'temperature' => 0.6,
        ];

        $response = Http::withToken($apiKey)
            ->acceptJson()
            ->timeout(30)
            ->post('https://api.groq.com/openai/v1/chat/completions', $payload);

        if ($response->status() === 429) {
            return response()->json([
                'message' => "Trop de demandes — patientez une minute avant de réessayer.",
            ], 429);
        }

        if ($response->failed()) {
            Log::error('Groq API error', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            return response()->json([
                'message' => "L'assistant est temporairement indisponible. Réessayez plus tard.",
            ], 502);
        }

        $reply = $response->json('choices.0.message.content');

        if (! is_string($reply) || trim($reply) === '') {
            return response()->json([
                'message' => "Je n'ai pas réussi à formuler une réponse. Reformulez votre question ?",
            ], 502);
        }

        return response()->json(['message' => trim($reply)]);
    }
}
