
<?php

require_once __DIR__ . '/../../includes/api.php';
api_iniciar('POST');

$d = api_entrada();

$datos = [
    'folio' => db_generar_folio('casos_clinicos', 'CC', 6),
    'id_paciente' => entrada_entero($d, 'pacienteId', 'El paciente', true, 1),
    'creado_por' => null,
    'nombre' => entrada_texto($d, 'nombreCaso', 'El nombre del caso', true, 150),
    'motivo_consulta' => entrada_texto($d, 'motivo', 'El motivo de consulta', true),
    'area' => entrada_texto($d, 'area', 'El área', false, 100),
    'datos_adicionales' => entrada_texto($d, 'datosAdicionales', 'Los datos adicionales'),
];

$id = db_insertar('casos_clinicos', $datos);

api_ok(['id' => $id, 'folio' => $datos['folio']], 201);
