const assert = require('node:assert/strict');

const alertaService = require('../src/services/alertaService');
const alertaRepository = require('../src/repositories/alertaRepository');

const obtenerOriginal = alertaRepository.obtenerHistorialAcademico;

const anio = new Date().getFullYear();

const crearCalificacion = (
    estudiante,
    evaluacion,
    nota,
    fecha,
    asignatura = 1
) => ({
    estudiante_id: estudiante,
    asignatura_id: asignatura,
    asignatura: 'Matemática',
    evaluacion_id: evaluacion,
    calificacion_id: evaluacion,
    nota,
    fecha
});

const ejecutarCaso = async (
    nombre,
    registros,
    esperado
) => {
    alertaRepository.obtenerHistorialAcademico = async () => registros;

    const resultado = await alertaService.evaluarAM01();

    assert.equal(
        resultado.length,
        esperado,
        `${nombre}: cantidad incorrecta de detecciones`
    );

    console.log(`APROBADO: ${nombre}`);
};

const main = async () => {
    try {
        await ejecutarCaso(
            'CASO A - Tres evaluaciones bajo 3.5',
            [
                crearCalificacion('TEST-A', 101, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-A', 102, 2.8, `${anio}-04-10`),
                crearCalificacion('TEST-A', 103, 3.1, `${anio}-04-20`)
            ],
            1
        );

        await ejecutarCaso(
            'CASO B - Solo dos evaluaciones bajo 3.5',
            [
                crearCalificacion('TEST-B', 201, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-B', 202, 2.8, `${anio}-04-10`)
            ],
            0
        );

        await ejecutarCaso(
            'CASO C - Nota exactamente 3.5',
            [
                crearCalificacion('TEST-C', 301, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-C', 302, 2.8, `${anio}-04-10`),
                crearCalificacion('TEST-C', 303, 3.5, `${anio}-04-20`)
            ],
            0
        );

        await ejecutarCaso(
            'CASO D - Evaluación duplicada',
            [
                crearCalificacion('TEST-D', 401, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-D', 401, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-D', 402, 2.8, `${anio}-04-10`)
            ],
            0
        );

        await ejecutarCaso(
            'CASO E - Semestres diferentes',
            [
                crearCalificacion('TEST-E', 501, 3.2, `${anio}-05-01`),
                crearCalificacion('TEST-E', 502, 2.8, `${anio}-06-10`),
                crearCalificacion('TEST-E', 503, 3.1, `${anio}-08-20`)
            ],
            0
        );

        await ejecutarCaso(
            'CASO F - Asignaturas diferentes',
            [
                crearCalificacion('TEST-F', 601, 3.2, `${anio}-04-01`, 1),
                crearCalificacion('TEST-F', 602, 2.8, `${anio}-04-10`, 1),
                crearCalificacion('TEST-F', 603, 3.1, `${anio}-04-20`, 2)
            ],
            0
        );

        await ejecutarCaso(
            'CASO G - Cuatro evaluaciones bajo 3.5',
            [
                crearCalificacion('TEST-G', 701, 3.2, `${anio}-04-01`),
                crearCalificacion('TEST-G', 702, 2.8, `${anio}-04-10`),
                crearCalificacion('TEST-G', 703, 3.1, `${anio}-04-20`),
                crearCalificacion('TEST-G', 704, 2.9, `${anio}-05-01`)
            ],
            1
        );

        await ejecutarCaso(
            'CASO H - Año anterior',
            [
                crearCalificacion('TEST-H', 801, 3.2, `${anio - 1}-04-01`),
                crearCalificacion('TEST-H', 802, 2.8, `${anio - 1}-04-10`),
                crearCalificacion('TEST-H', 803, 3.1, `${anio - 1}-04-20`)
            ],
            0
        );

        console.log('\n====================================');
        console.log('TODAS LAS PRUEBAS AM-01 APROBADAS');
        console.log('====================================');

    } finally {
        alertaRepository.obtenerHistorialAcademico = obtenerOriginal;
    }
};

main().catch(error => {
    console.error('\nPRUEBA FALLIDA:', error.message);
    process.exitCode = 1;
});