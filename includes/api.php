
<?php

require_once __DIR__ . '/db.php';

class ApiError extends Exception
{
    public $http;

    public function __construct(string $mensaje, int $http = 400)
    {
        parent::__construct($mensaje);
        $this->http = $http;
    }
}

function api_iniciar(string $metodo = 'POST'): void
{
    ini_set('display_errors', '0');
    set_exception_handler('api_manejar_excepcion');

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');

    $origen = $_SERVER['HTTP_ORIGIN'] ?? '';

    $permitidos = [
        'https://gleaming-snickerdoodle-e60abf.netlify.app'
    ];

    $permitidosEnv = array_filter(
        array_map('trim', explode(',', getenv('CORS_ALLOWED_ORIGINS') ?: ''))
    );

    $permitidos = array_unique(array_merge($permitidos, $permitidosEnv));

    if ($origen !== '') {
        if (!in_array($origen, $permitidos, true)) {
            throw new ApiError('Origen no permitido.', 403);
        }

        header('Access-Control-Allow-Origin: ' . $origen);
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $metodo) {
        header('Allow: ' . $metodo);
        throw new ApiError('Método no permitido.', 405);
    }
}

function api_responder(array $datos, int $http = 200): void
{
    http_response_code($http);
    echo json_encode(
        $datos,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

function api_ok(array $datos = [], int $http = 200): void
{
    api_responder(['success' => true] + $datos, $http);
}

function api_error(string $mensaje, int $http = 400): void
{
    api_responder(['success' => false, 'mensaje' => $mensaje], $http);
}

function api_entrada(): array
{
    $tipo = $_SERVER['CONTENT_TYPE'] ?? '';

    if (stripos($tipo, 'application/json') !== 0) {
        throw new ApiError('El Content-Type debe ser application/json.', 415);
    }

    $datos = json_decode((string) file_get_contents('php://input'), true);

    if (!is_array($datos)) {
        throw new ApiError('Datos inválidos.');
    }

    return $datos;
}

function api_manejar_excepcion(Throwable $e): void
{
    if ($e instanceof ApiError) {
        api_error($e->getMessage(), $e->http);
    }

    if ($e instanceof PDOException) {
        $codigoMysql = (int) ($e->errorInfo[1] ?? 0);

        switch ($codigoMysql) {
            case 1451:
                api_error('No se puede eliminar: tiene registros relacionados (citas, casos o tratamientos).', 409);
            case 1452:
                api_error('El registro relacionado (por ejemplo el paciente) no existe.', 400);
            case 1062:
                api_error('Ya existe un registro con esos datos.', 409);
            case 3819:
            case 4025:
                api_error('Los datos no cumplen las reglas de validación.', 400);
        }
    }

    error_log('[Quiropracticly] ' . get_class($e) . ': ' . $e->getMessage()
        . ' en ' . $e->getFile() . ':' . $e->getLine());

    api_error('Error interno del servidor.', 500);
}

function entrada_texto(array $d, string $campo, string $etiqueta, bool $obligatorio = false, int $max = 0): ?string
{
    $v = $d[$campo] ?? null;

    if ($v !== null && !is_scalar($v)) {
        throw new ApiError("$etiqueta no es válido.");
    }

    $v = $v === null ? '' : trim((string) $v);

    if ($v === '') {
        if ($obligatorio) {
            throw new ApiError("$etiqueta es obligatorio.");
        }
        return null;
    }

    if ($max > 0 && texto_largo($v) > $max) {
        throw new ApiError("$etiqueta no puede superar $max caracteres.");
    }

    return $v;
}

function entrada_entero(array $d, string $campo, string $etiqueta, bool $obligatorio = false, ?int $min = null): ?int
{
    $v = $d[$campo] ?? null;

    if ($v === null || $v === '') {
        if ($obligatorio) {
            throw new ApiError("$etiqueta es obligatorio.");
        }
        return null;
    }

    $n = filter_var($v, FILTER_VALIDATE_INT);

    if ($n === false || ($min !== null && $n < $min)) {
        throw new ApiError("$etiqueta no es válido.");
    }

    return $n;
}

function entrada_fecha(array $d, string $campo, string $etiqueta, bool $obligatorio = false): ?string
{
    $v = entrada_texto($d, $campo, $etiqueta, $obligatorio);

    if ($v === null) {
        return null;
    }

    $f = DateTimeImmutable::createFromFormat('!Y-m-d', $v);

    if (!$f || $f->format('Y-m-d') !== $v) {
        throw new ApiError("$etiqueta no es una fecha válida.");
    }

    return $v;
}

function entrada_hora(array $d, string $campo, string $etiqueta, bool $obligatorio = false): ?string
{
    $v = entrada_texto($d, $campo, $etiqueta, $obligatorio);

    if ($v === null) {
        return null;
    }

    foreach (['H:i:s', 'H:i'] as $formato) {
        $f = DateTimeImmutable::createFromFormat('!' . $formato, $v);

        if ($f && $f->format($formato) === $v) {
            return $f->format('H:i:s');
        }
    }

    throw new ApiError("$etiqueta no es una hora válida.");
}

function entrada_opcion(array $d, string $campo, string $etiqueta, array $permitidos, ?string $defecto = null): string
{
    $v = $d[$campo] ?? $defecto;

    if (!is_string($v) || !in_array($v, $permitidos, true)) {
        throw new ApiError("$etiqueta no es válido.");
    }

    return $v;
}

function texto_largo(string $texto): int
{
    return function_exists('mb_strlen') ? mb_strlen($texto) : strlen(utf8_decode($texto));
}

function separar_nombre(string $completo): array
{
    $partes = preg_split('/\s+/', trim($completo), 2);

    if (count($partes) < 2 || $partes[1] === '') {
        throw new ApiError('Ingresa nombre y apellidos.');
    }

    return $partes;
}

function interpretar_sesiones(?string $texto): array
{
    $texto = trim((string) $texto);

    if ($texto === '') {
        return [0, null];
    }

    $partes = array_map('trim', explode('/', $texto));

    if (count($partes) > 2) {
        throw new ApiError('Escribe las sesiones en el formato 0 / 10.');
    }

    $hechas = $partes[0] === '' ? 0 : filter_var($partes[0], FILTER_VALIDATE_INT);
    $total = count($partes) === 2 ? filter_var($partes[1], FILTER_VALIDATE_INT) : null;

    if (
        $hechas === false ||
        $hechas < 0 ||
        (count($partes) === 2 && ($total === false || $total < 1 || $hechas > $total))
    ) {
        throw new ApiError('Escribe las sesiones en el formato 0 / 10.');
    }

    return [$hechas, $total];
}
