

// ==================================================
// ATEDA - PRUEBA DE TOLERANCIA A FALLOS DE OLLAMA
// ==================================================

const pool = require('./src/config/database');

const {
    evaluarTodasLasAlertas
} = require('./src/services/alertaService');

// ==================================================
// EJECUTAR PRUEBA
// ==================================================

const ejecutarPrueba = async () => {

    try {

        console.log(
            '\nINICIANDO PRUEBA DEL MOTOR ATEDA\n'
        );

        const resultado = await evaluarTodasLasAlertas({
            incluirLLM: true
        });

        // ==================================================
        // MOSTRAR RESULTADOS
        // ==================================================

        console.log('\nRESUMEN POR REGLA:\n');
        console.log(resultado.resumen);

        // ==================================================
// VERIFICAR CAMPOS DE EVIDENCIA POR REGLA
// ==================================================

const camposEvidencia = [
    'calificacion_id',
    'calificaciones_id',
    'evaluacion_id',
    'evaluaciones_id',
    'asistencia_id',
    'asistencias_id',
    'observacion_id',
    'observaciones_id'
];

const evidenciasPorRegla = {};

for (const deteccion of resultado.alertas) {

    const regla = deteccion.regla;

    if (!evidenciasPorRegla[regla]) {
        evidenciasPorRegla[regla] = new Set();
    }

    for (const campo of camposEvidencia) {

        if (deteccion[campo] !== undefined) {
            evidenciasPorRegla[regla].add(campo);
        }
    }
}

    console.log('\nCAMPOS DE EVIDENCIA POR REGLA:\n');

    for (const [regla, campos] of Object.entries(evidenciasPorRegla)) {

        console.log(
            `${regla}: ${[...campos].join(', ') || 'SIN IDENTIFICADORES'}`
        );
    }

    const deteccionesAM05 = resultado.alertas.filter(
        alerta => alerta.regla === 'AM-05'
    );

    console.log('\nDETALLE DE AM-05:\n');

    console.dir(
        deteccionesAM05.map(deteccion => ({
            estudiante_id: deteccion.estudiante_id,
            regla: deteccion.regla,
            nivel: deteccion.nivel,
            observaciones_id: deteccion.observaciones_id,
            fecha: deteccion.fecha
        })),
        { depth: null }
    );
    // ==================================================
// DETECCIONES DEL ESTUDIANTE EST002
// ==================================================

const deteccionesEST002 = resultado.alertas.filter(
    deteccion => deteccion.estudiante_id === 'EST002'
);

    console.log('\nDETECCIONES DE EST002:\n');

    console.dir(
        deteccionesEST002.map(deteccion => ({
            regla: deteccion.regla,
            nivel: deteccion.nivel,
            calificacion_id: deteccion.calificacion_id,
            calificaciones_id: deteccion.calificaciones_id,
            evaluacion_id: deteccion.evaluacion_id,
            evaluaciones_id: deteccion.evaluaciones_id,
            asistencia_id: deteccion.asistencia_id,
            asistencias_id: deteccion.asistencias_id,
            observacion_id: deteccion.observacion_id,
            observaciones_id: deteccion.observaciones_id
        })),
        { depth: null }
    );
        console.log('\nTOTAL DE DETECCIONES:');
        console.log(resultado.total);

        console.log('\nEVALUACIÓN COMPLETA:');
        console.log(resultado.evaluacionCompleta);

        console.log('\nERRORES DETECTADOS:\n');
        console.log(resultado.errores);

        // ==================================================
        // VERIFICAR CONTINUIDAD
        // ==================================================

    if (
        resultado.resumen['AZ-08'] === null &&
        resultado.reglasOmitidas.includes('AZ-08') &&
        typeof resultado.resumen['AZ-09'] === 'number' &&
        resultado.evaluacionCompleta === false &&
        resultado.errores.length === 0
    ) {
        console.log(
            '\nPRUEBA EXITOSA: motor ejecutado sin LLM.'
        );
    } else {
        console.log(
            '\nPRUEBA NO SUPERADA: revisar resultados.'
        );
    }

    } catch (error) {

        console.error(
            '\nERROR GENERAL DEL MOTOR:',
            error.message
        );

    } finally {

        await pool.end();

    }
};

ejecutarPrueba();

