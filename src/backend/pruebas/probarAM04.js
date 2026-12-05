const assert = require('node:assert/strict');

const alertaService = require('../src/services/alertaService');
const alertaRepository = require('../src/repositories/alertaRepository');

const original = alertaRepository.obtenerAsistenciasBajas;
const anio = new Date().getFullYear();

const crear = (estudiante, mes, porcentaje, id) => ({
    estudiante_id: estudiante,
    asistencia_id: id,
    anio,
    mes,
    porcentaje_asistencia: porcentaje
});

const ejecutarCaso = async (nombre, registros, esperado) => {

    alertaRepository.obtenerAsistenciasBajas =
        async () => registros;

    const resultado = await alertaService.evaluarAM04();

    assert.equal(
        resultado.length,
        esperado,
        `${nombre}: detecciones incorrectas`
    );

    assert.ok(
        resultado.every(alerta =>
            alerta.regla === 'AM-04' &&
            alerta.nivel === 'Amarillo' &&
            alerta.asistencias_id.length === 2
        ),
        `${nombre}: estructura de detección incorrecta`
    );

    console.log(`APROBADO: ${nombre}`);
};

const main = async () => {

    try {

        await ejecutarCaso(
            'CASO A - Dos meses consecutivos bajo 85%',
            [
                crear('A', 4, 82, 101),
                crear('A', 5, 79, 102)
            ],
            1
        );

        await ejecutarCaso(
            'CASO B - Un solo mes bajo 85%',
            [crear('B', 4, 82, 201)],
            0
        );

        await ejecutarCaso(
            'CASO C - Meses no consecutivos',
            [
                crear('C', 4, 82, 301),
                crear('C', 6, 79, 302)
            ],
            0
        );

        await ejecutarCaso(
            'CASO D - Un mes exactamente en 85%',
            [
                crear('D', 4, 82, 401),
                crear('D', 5, 85, 402)
            ],
            0
        );

        await ejecutarCaso(
            'CASO E - Tres meses consecutivos',
            [
                crear('E', 4, 82, 501),
                crear('E', 5, 79, 502),
                crear('E', 6, 81, 503)
            ],
            2
        );

        await ejecutarCaso(
            'CASO F - Estudiantes diferentes',
            [
                crear('F1', 4, 82, 601),
                crear('F2', 5, 79, 602)
            ],
            0
        );

        await ejecutarCaso(
            'CASO G - Año anterior',
            [
                { ...crear('G', 4, 82, 701), anio: anio - 1 },
                { ...crear('G', 5, 79, 702), anio: anio - 1 }
            ],
            0
        );

        await ejecutarCaso(
            'CASO H - Dos estudiantes con persistencia',
            [
                crear('H1', 4, 82, 801),
                crear('H1', 5, 79, 802),
                crear('H2', 7, 80, 803),
                crear('H2', 8, 81, 804)
            ],
            2
        );

        console.log('\n====================================');
        console.log('TODAS LAS PRUEBAS AM-04 APROBADAS');
        console.log('====================================');

    } finally {
        alertaRepository.obtenerAsistenciasBajas = original;
    }
};

main().catch(error => {
    console.error('PRUEBA FALLIDA:', error.message);
    process.exitCode = 1;
});