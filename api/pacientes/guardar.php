
<?php

require_once __DIR__ . '/../../includes/api.php';
api_iniciar('POST');

$d = api_entrada();

[$nombre, $apellidos] = separar_nombre(entrada_texto($d, 'nombre', 'El nombre', true, 250));

if (texto_largo($nombre) > 100 || texto_largo($apellidos) > 150) {
    throw new ApiError('El nombre o los apellidos son demasiado largos.');
}

$fechaNac = entrada_fecha($d, 'fechaNacimiento', 'La fecha de nacimiento');
$telefono = entrada_texto($d, 'telefono', 'El teléfono', false, 20);
$notas = entrada_texto($d, 'notas', 'Las notas');
$estado = entrada_opcion($d, 'estado', 'El estado', ['Activo', 'Inactivo'], 'Activo');

$citaFecha = entrada_fecha($d, 'citaFecha', 'La fecha de la cita');
$citaHora = entrada_hora($d, 'citaHora', 'La hora de la cita');
$citaTipo = entrada_texto($d, 'citaTipo', 'El tipo de cita', false, 255) ?? 'Consulta';

if (($citaFecha === null) !== ($citaHora === null)) {
    throw new ApiError('Para la cita inicial indica fecha y hora.');
}

$tratNombre = entrada_texto($d, 'tratamiento', 'El tratamiento', false, 150);
[$sesHechas, $sesTotales] = interpretar_sesiones($d['sesiones'] ?? '');

$resultado = db_transaccion(function () use (
    $nombre, $apellidos, $fechaNac, $telefono, $notas, $estado,
    $citaFecha, $citaHora, $citaTipo, $tratNombre, $sesHechas, $sesTotales
) {
    $folio = db_generar_folio('pacientes', 'PAC', 5);

    $id = db_insertar('pacientes', [
        'folio' => $folio,
        'nombre' => $nombre,
        'apellidos' => $apellidos,
        'fecha_nacimiento' => $fechaNac,
        'telefono' => $telefono,
        'notas' => $notas,
        'estado' => $estado,
        'creado_por' => null,
    ]);

    $citaId = null;

    if ($citaFecha !== null) {
        $citaId = db_insertar('citas', [
            'folio' => db_generar_folio('citas', 'CIT'),
            'id_paciente' => $id,
            'fecha_hora' => $citaFecha . ' ' . $citaHora,
            'duracion_minutos' => 30,
            'motivo' => $citaTipo,
            'estado' => 'Pendiente',
        ]);
    }

    $tratId = null;

    if ($tratNombre !== null) {
        $tratId = db_insertar('tratamientos', [
            'folio' => db_generar_folio('tratamientos', 'TRA'),
            'id_paciente' => $id,
            'nombre' => $tratNombre,
            'fecha_inicio' => date('Y-m-d'),
            'sesiones_completadas' => $sesHechas,
            'sesiones_totales' => $sesTotales,
            'estado' => 'Activo',
        ]);
    }

    return [
        'id' => $id,
        'folio' => $folio,
        'citaId' => $citaId,
        'tratamientoId' => $tratId
    ];
});

api_ok($resultado + ['mensaje' => 'Paciente registrado correctamente.'], 201);
