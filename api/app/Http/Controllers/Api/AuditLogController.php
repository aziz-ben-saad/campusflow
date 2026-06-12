<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AuditLogController extends Controller
{
    /**
     * Map short type aliases coming from query strings to their fully-qualified
     * model class. Prevents callers from probing arbitrary models.
     *
     * @var array<string, class-string>
     */
    private const TYPE_ALIASES = [
        'Student' => Student::class,
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = AuditLog::query()->with('user');

        if ($request->filled('auditable_type')) {
            $alias = (string) $request->input('auditable_type');
            $resolved = self::TYPE_ALIASES[$alias] ?? null;
            if ($resolved === null) {
                return AuditLogResource::collection(AuditLog::query()->whereRaw('1=0')->paginate($perPage));
            }
            $query->where('auditable_type', $resolved);
        }

        if ($request->filled('auditable_id')) {
            $query->where('auditable_id', (int) $request->input('auditable_id'));
        }

        if ($request->filled('user_id')) {
            $query->where('user_id', (int) $request->input('user_id'));
        }

        if ($request->filled('event') && in_array($request->input('event'), AuditLog::EVENTS, true)) {
            $query->where('event', $request->input('event'));
        }

        $query->orderByDesc('created_at')->orderByDesc('id');

        return AuditLogResource::collection($query->paginate($perPage));
    }
}
