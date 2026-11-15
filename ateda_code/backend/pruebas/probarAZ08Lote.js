const pool = require('../src/config/database');

const { analizarObservaciones } = require(
    '../src/services/analisisObservacionesService'
);

const { validarAnalisisObservaciones } = require(
    '../src/services/validacionObservacionesService'
);

const ejecutar = async () => {
    try {
        const consulta = await pool.query(`
            SELECT observacion_id, estudiante_id, fecha,
                   dimension, caracter, texto
            FROM observaciones
            WHERE estudiante_id IN (
                SELECT estudiante_id
                FROM observaciones
                GROUP BY estudiante_id
                ORDER BY estudiante_id
                LIMIT 10
            )
            ORDER BY estudiante_id, fecha, observacion_id
        `);

        const estudiantes = new Map();

        for (const observacion of consulta.rows) {
            if (!estudiantes.has(observacion.estudiante_id)) {
                estudiantes.set(observacion.estudiante_id, []);
            }

            estudiantes.get(observacion.estudiante_id).push(observacion);
        }

        let detectadas = 0;
        let descartadas = 0;
        let errores = 0;

        console.time('Tiempo total AZ-08');

        for (const [estudianteId, observaciones] of estudiantes) {
            try {
                const analisis = await analizarObservaciones(observaciones);

                const detectada = validarAnalisisObservaciones(
                    analisis,
                    observaciones
                );
                if (detectada) {
                    console.log('Motivo:', analisis.descripcion);
                    console.log('Evidencias:', analisis.observaciones_id);
                }   

                if (detectada) detectadas++;
                else descartadas++;

                console.log(
                    `${estudianteId}: ${detectada ? 'DETECTADA' : 'DESCARTADA'}`
                );

            } catch (error) {
                errores++;
                console.error(`${estudianteId}: ERROR - ${error.message}`);
            }
        }

        console.timeEnd('Tiempo total AZ-08');

        console.log({
            estudiantesAnalizados: estudiantes.size,
            detectadas,
            descartadas,
            errores
        });

    } catch (error) {
        console.error('Error general:', error.message);
    } finally {
        await pool.end();
    }
};

ejecutar();