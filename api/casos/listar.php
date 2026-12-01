
<?php

require_once __DIR__ . '/../../includes/api.php';
api_iniciar('GET');

$casos = db_todos("
    SELECT
        c.id_caso AS id,
        c.folio,
        c.id_paciente AS pacienteId,
        c.nombre AS nombreCaso,
        c.motivo_consulta AS motivo,
        c.area,
        c.datos_adicionales AS datosAdicionales,
        c.estado
    FROM casos_clinicos c
    ORDER BY c.id_caso DESC
");

api_ok(['casosClinicos' => $casos]);
