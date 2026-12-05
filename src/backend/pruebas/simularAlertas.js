
const alertaService = require('../src/services/alertaService');
const pool = require('../src/config/database');

// ==================================================
// ATEDA - SIMULACIÓN DEL MOTOR DE ALERTAS
// SIN MODIFICAR POSTGRESQL
// ==================================================

const simularAlertas = async () => {

    try {

        console.log('\n====================================');
        console.log('ATEDA - SIMULACIÓN DEL MOTOR');
        console.log('====================================\n');

        // Evaluar reglas sin utilizar el LLM.
        // No se llama a registrarAlertasGenerales().

        const resultado = await alertaService.evaluarTodasLasAlertas({
            incluirLLM: false
        });

        // ==========================================
        // RESUMEN POR REGLA
        // ==========================================

        console.log('RESULTADOS POR REGLA\n');

        for (let numero = 1; numero <= 9; numero++) {

            const codigo = `AZ-${String(numero).padStart(2, '0')}`;

            const cantidad = resultado.resumen[codigo];

            if (cantidad === null) {
                console.log(`${codigo}: OMITIDA`);
            } else {
                console.log(`${codigo}: ${cantidad} detecciones`);
            }
        }

        // ==========================================
        // RESUMEN GENERAL
        // ==========================================

        console.log('\n====================================');
        console.log('RESUMEN GENERAL');
        console.log('====================================');

        console.log('Total de detecciones:', resultado.total);
        console.log('Estudiantes detectados:', resultado.totalEstudiantes);
        console.log('Evaluación completa:', resultado.evaluacionCompleta);
        console.log('Reglas omitidas:', resultado.reglasOmitidas);

        // ==========================================
        // ESTUDIANTES CON MÁS DETECCIONES
        // ==========================================

        const estudiantesOrdenados = Object.entries(resultado.estudiantes)
            .map(([estudianteId, datos]) => ({
                estudiante: estudianteId,
                detecciones: datos.total,
                reglas: Object.keys(datos.reglas).join(', ')
            }))
            .sort((a, b) => b.detecciones - a.detecciones)
            .slice(0, 10);

        console.log('\nESTUDIANTES CON MÁS DETECCIONES\n');

        console.table(estudiantesOrdenados);

        console.log('\nVALIDACIÓN DE ESCENARIOS SINTÉTICOS\n');

        const escenarios = [
            ['AZ-02', 'EST052'],
            ['AZ-05', 'EST045'],
            ['AZ-06', 'EST053'],
            ['AZ-09', 'EST038']
        ];

        for (const [regla, estudianteId] of escenarios) {
            const detectado = Boolean(
                resultado.estudiantes[estudianteId]?.reglas?.[regla]
            );

            console.log(
                `${regla} - ${estudianteId}: ${detectado ? 'DETECTADA' : 'NO DETECTADA'}`
            );
        }

        console.log('\nSimulación finalizada.');
        console.log('No se ejecutaron operaciones de escritura.\n');

    } catch (error) {

        console.error('Error durante la simulación:', error);

        process.exitCode = 1;

    } finally {

        await pool.end();

    }
};

simularAlertas();
