// ==================================================
// ATEDA - PRUEBA AISLADA DE RECURRENCIA
// ==================================================

// Evidencias históricas de una alerta cerrada.
const evidenciasRegistradas = [
    {
        regla: 'AZ-07',
        tipo_evidencia: 'ASISTENCIA',
        evidencia_id: 'ASI_ANTIGUA_001',
        estado: 'CERRADO'
    }
];

// ==================================================
// SIMULAR DETECCIONES
// ==================================================

const detecciones = [
    {
        estudiante_id: 'EST010',
        regla: 'AZ-07',
        asistencia_id: 'ASI_ANTIGUA_001'
    },
    {
        estudiante_id: 'EST010',
        regla: 'AZ-07',
        asistencia_id: 'ASI_NUEVA_001'
    }
];

// ==================================================
// CONSTRUIR HISTORIAL DE EVIDENCIAS CERRADAS
// ==================================================

const evidenciasCerradas = new Set(
    evidenciasRegistradas
        .filter(registro => registro.estado === 'CERRADO')
        .map(registro => [
            registro.regla,
            registro.tipo_evidencia,
            registro.evidencia_id
        ].join('|'))
);

// ==================================================
// FILTRAR DETECCIONES
// ==================================================

const deteccionesNuevas = detecciones.filter(deteccion => {

    const clave = [
        deteccion.regla,
        'ASISTENCIA',
        deteccion.asistencia_id
    ].join('|');

    return !evidenciasCerradas.has(clave);
});

// ==================================================
// RESULTADOS
// ==================================================

console.log('\n====================================');
console.log('ATEDA - PRUEBA AISLADA');
console.log('====================================\n');

console.log('Detecciones recibidas:', detecciones.length);
console.log('Detecciones nuevas:', deteccionesNuevas.length);

console.table(deteccionesNuevas);

const pruebaCorrecta =
    deteccionesNuevas.length === 1 &&
    deteccionesNuevas[0].asistencia_id === 'ASI_NUEVA_001';

console.log(
    pruebaCorrecta
        ? '\nPRUEBA CORRECTA: Evidencia nueva identificada.'
        : '\nERROR: El filtro de recurrencia no produjo el resultado esperado.'
);