
<?php

require_once __DIR__ . '/../../includes/api.php';
api_iniciar('GET');

$citas = db_todos("
    SELECT
        c.id_cita AS id,
        c.folio,
        c.id_paciente AS pacienteId,
        c.id_profesional AS profesionalId,
        DATE_FORMAT(c.fecha_hora, '%Y-%m-%d') AS fecha,
        TIME_FORMAT(c.fecha_hora, '%H:%i') AS hora,
        c.duracion_minutos AS duracion,
        c.motivo AS tipo,
        c.estado,
        c.notas
    FROM citas c
    ORDER BY c.fecha_hora ASC
");

api_ok(['citas' => $citas]);
