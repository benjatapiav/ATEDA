// ==================================================
// ATEDA - PRUEBA DE INTEGRACIÓN DE RECURRENCIA
// ==================================================

const alertaService = require('./src/services/alertaService');
const pool = require('./src/config/database');

const ejecutarPrueba = async () => {

    try {

        console.log('\n====================================');
        console.log('ATEDA - PRUEBA DE RECURRENCIA');
        console.log('====================================\n');

        // ==================================================
        // ESTADO ANTES DE EJECUTAR EL MOTOR
        // ==================================================

        const consulta = `
            SELECT
                (SELECT COUNT(*) FROM alertas)::INTEGER
                    AS total_alertas,
                (SELECT COUNT(*) FROM alerta_evidencia)::INTEGER
                    AS total_evidencias
        `;

        const antes = (await pool.query(consulta)).rows[0];

        console.log('ESTADO INICIAL');
        console.table([antes]);

        // ==================================================
        // EJECUTAR MOTOR DE ALERTAS
        // ==================================================

        const resultado =
            await alertaService.registrarAlertasGenerales();

        console.log('\nRESULTADO DEL MOTOR');
        console.log('Detecciones:', resultado.totalDetecciones);
        console.log('Estudiantes:', resultado.totalEstudiantes);
        console.log('Alertas creadas:', resultado.alertasCreadas);

        // ==================================================
        // ESTADO DESPUÉS DE EJECUTAR EL MOTOR
        // ==================================================

        const despues = (await pool.query(consulta)).rows[0];

        console.log('\nESTADO FINAL');
        console.table([despues]);

        console.log('\nCOMPARACIÓN');

        console.table([{
            alertas_antes: antes.total_alertas,
            alertas_despues: despues.total_alertas,
            evidencias_antes: antes.total_evidencias,
            evidencias_despues: despues.total_evidencias
        }]);

        const pruebaCorrecta =
            resultado.alertasCreadas === 0 &&
            antes.total_alertas === despues.total_alertas &&
            antes.total_evidencias === despues.total_evidencias;

        console.log(
            pruebaCorrecta
                ? '\nPRUEBA CORRECTA: No se crearon registros nuevos.'
                : '\nATENCIÓN: Se detectaron cambios. Revisar resultados.'
        );

    } catch (error) {

        console.error('\nERROR EN LA PRUEBA:', error);
        process.exitCode = 1;

    } finally {

        await pool.end();
    }
};

ejecutarPrueba();