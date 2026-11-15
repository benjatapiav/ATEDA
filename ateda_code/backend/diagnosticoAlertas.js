// ==================================================
// ATEDA - DIAGNÓSTICO DEL MOTOR DE ALERTAS
// ==================================================

const alertaService = require('./src/services/alertaService');
const pool = require('./src/config/database');

const ejecutarDiagnostico = async () => {

    try {

        console.log('\n====================================');
        console.log('ATEDA - DIAGNÓSTICO DE ALERTAS');
        console.log('====================================\n');

        // Ejecutar solamente las reglas de detección.
        const resultado = await alertaService.evaluarTodasLasAlertas();

// ==================================================
// DIAGNÓSTICO DE RECURRENCIA
// ==================================================

const consultaEvidencias = `
    SELECT
        a.estudiante_id,
        a.estado,
        ae.regla,
        ae.tipo_evidencia,
        ae.evidencia_id
    FROM alerta_evidencia ae
    INNER JOIN alertas a
        ON a.alerta_id = ae.alerta_id
`;

const evidenciasBD = (await pool.query(consultaEvidencias)).rows;

const clavesCerradas = new Set(
    evidenciasBD
        .filter(e => e.estado === 'CERRADO')
        .map(e => [
            e.estudiante_id,
            e.regla,
            e.tipo_evidencia,
            e.evidencia_id
        ].join('|'))
);

const resumenRecurrencia = new Map();

for (const deteccion of resultado.alertas) {

    const estudianteId = deteccion.estudiante_id;

    const evidencias = [];

    const agregar = (tipo, ids) => {
        for (const id of Array.isArray(ids) ? ids : [ids]) {
            if (id != null) {
                evidencias.push({
                    tipo,
                    id: String(id)
                });
            }
        }
    };

    if (deteccion.calificacion_id != null) {
        agregar('CALIFICACION', deteccion.calificacion_id);
    }

    if (deteccion.calificaciones_id != null) {
        agregar('CALIFICACION', deteccion.calificaciones_id);
    }

    if (deteccion.asistencia_id != null) {
        agregar('ASISTENCIA', deteccion.asistencia_id);
    }

    if (deteccion.observaciones_id != null) {
        agregar('OBSERVACION', deteccion.observaciones_id);
    }

    const tieneEvidenciaNueva = evidencias.some(e => {
        const clave = [
            estudianteId,
            deteccion.regla,
            e.tipo,
            e.id
        ].join('|');

        return !clavesCerradas.has(clave);
    });

    if (!resumenRecurrencia.has(estudianteId)) {
        resumenRecurrencia.set(estudianteId, {
            estudiante_id: estudianteId,
            detecciones_repetidas: 0,
            detecciones_nuevas: 0
        });
    }

    const resumen = resumenRecurrencia.get(estudianteId);

    if (tieneEvidenciaNueva) {
        resumen.detecciones_nuevas++;
    } else {
        resumen.detecciones_repetidas++;
    }
}

console.log('\nDIAGNÓSTICO DE RECURRENCIA');
console.table([...resumenRecurrencia.values()]);



// ==================================================
// IDENTIFICAR EVIDENCIAS UTILIZADAS POR AZ-08
// ==================================================

const deteccionesAZ08 = resultado.alertas
    .filter(deteccion => deteccion.regla === 'AZ-08')
    .map(deteccion => ({
        estudiante_id: deteccion.estudiante_id,
        observaciones_id: deteccion.observaciones_id,
        fecha: deteccion.fecha
    }));

console.log('\nEVIDENCIAS UTILIZADAS POR AZ-08');

console.dir(deteccionesAZ08, {
    depth: null
});

        console.log('Total de detecciones:', resultado.total);
        console.log('Estudiantes detectados:', resultado.totalEstudiantes);

        console.log('\nDETECCIONES POR REGLA');

        console.table(resultado.resumen);

        // ==================================================
        // MOSTRAR DETECCIONES POR ESTUDIANTE
        // ==================================================

        console.log('\nDETECCIONES POR ESTUDIANTE');

        const resumenEstudiantes = Object.entries(
            resultado.estudiantes
        ).map(([estudianteId, informacion]) => ({

            estudiante_id: estudianteId,
            total_detecciones: informacion.total,
            reglas: Object.keys(informacion.reglas).join(', ')

        }));

        console.table(resumenEstudiantes);

        // ==================================================
        // COMPROBAR EVIDENCIAS HISTÓRICAS
        // ==================================================

        const consulta = `
            SELECT
                a.alerta_id,
                a.estudiante_id,
                a.estado,
                COUNT(ae.alerta_evidencia_id)::INTEGER
                    AS total_evidencias
            FROM alertas AS a
            LEFT JOIN alerta_evidencia AS ae
                ON ae.alerta_id = a.alerta_id
            GROUP BY
                a.alerta_id,
                a.estudiante_id,
                a.estado
            ORDER BY a.alerta_id
        `;

        const respuesta = await pool.query(consulta);

        console.log('\nALERTAS REGISTRADAS EN POSTGRESQL');

        console.table(respuesta.rows);

        console.log('\nDiagnóstico finalizado.');
        console.log('No se han realizado modificaciones en la base de datos.');

    } catch (error) {

        console.error('\nError durante el diagnóstico:');
        console.error(error);

        process.exitCode = 1;

    } finally {

        await pool.end();

    }
};

ejecutarDiagnostico();