const pool = require('../src/config/database');

const { analizarObservaciones } = require(
    '../src/services/analisisObservacionesService'
);

const { validarAnalisisObservaciones } = require(
    '../src/services/validacionObservacionesService'
);

const ejecutar = async () => {
    try {
        const resultado = await pool.query(`
            SELECT
                observacion_id,
                estudiante_id,
                fecha,
                dimension,
                caracter,
                texto
            FROM observaciones
            WHERE estudiante_id = $1
            ORDER BY fecha, observacion_id
        `, ['EST001']);

        const observaciones = resultado.rows;

        console.log('Observaciones:', observaciones.length);

        const analisis = await analizarObservaciones(observaciones);

        console.log('Análisis LLM:', analisis);

        console.log(
            'AZ-08 detectada:',
            validarAnalisisObservaciones(analisis, observaciones)
        );

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await pool.end();
    }
};

ejecutar();