
const assert = require('node:assert/strict');

const alertaRepository = require('../src/repositories/alertaRepository');
const alertaService = require('../src/services/alertaService');
const pool = require('../src/config/database');

const obtenerOriginal =
    alertaRepository.obtenerCalificacionesPorTipo;

const anioActual = new Date().getFullYear();

// ==================================================
// CREAR CALIFICACIÓN SIMULADA
// ==================================================

function crearCalificacion(
    estudianteId,
    evaluacionId,
    asignaturaId,
    nota,
    fecha,
    clasificacion = 'No troncal'
) {

    return {
        estudiante_id: estudianteId,
        asignatura_id: asignaturaId,
        asignatura: `Asignatura ${asignaturaId}`,
        evaluacion_id: evaluacionId,
        calificacion_id: `CAL-${evaluacionId}-${nota}`,
        nota,
        fecha,
        clasificacion
    };
}

// ==================================================
// EJECUTAR PRUEBA
// ==================================================

async function ejecutarPrueba(
    nombre,
    calificaciones,
    cantidadEsperada
) {

    console.log('\n====================================');
    console.log(nombre);
    console.log('====================================');

    alertaRepository.obtenerCalificacionesPorTipo =
        async () => calificaciones;

    const resultados = await alertaService.evaluarAZ06();

    console.log('Registros simulados:', calificaciones.length);
    console.log('Detecciones esperadas:', cantidadEsperada);
    console.log('Detecciones obtenidas:', resultados.length);
    console.log('Resultados:', resultados);

    assert.equal(
        resultados.length,
        cantidadEsperada,
        `${nombre}: cantidad de detecciones incorrecta`
    );

    for (const resultado of resultados) {

        assert.equal(resultado.regla, 'AZ-06');
        assert.equal(resultado.nivel, 'Azul');
        assert.equal(resultado.calificaciones_id.length, 4);

        assert.equal(
            new Set(resultado.evaluaciones_id).size,
            4,
            'Las cuatro evaluaciones deben ser distintas'
        );

        const seleccion = calificaciones.filter(
            registro => resultado.evaluaciones_id.includes(
                registro.evaluacion_id
            )
        );

        assert.ok(
            new Set(seleccion.map(
                registro => registro.asignatura_id
            )).size >= 2,
            'Deben participar al menos dos asignaturas'
        );
    }

    console.log(`APROBADA: ${nombre}`);
}

// ==================================================
// CASOS CONTROLADOS
// ==================================================

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - PRUEBAS CONTROLADAS AZ-06');
    console.log('====================================');

    try {

        await ejecutarPrueba(
            'CASO A - Combinación válida',
            [
                crearCalificacion('TEST-A', 101, 10, 3.2, `${anioActual}-04-01`),
                crearCalificacion('TEST-A', 102, 10, 3.1, `${anioActual}-04-05`),
                crearCalificacion('TEST-A', 103, 11, 3.3, `${anioActual}-04-10`),
                crearCalificacion('TEST-A', 104, 11, 3.0, `${anioActual}-04-15`)
            ],
            1
        );

        await ejecutarPrueba(
            'CASO B - Una sola asignatura',
            [
                crearCalificacion('TEST-B', 201, 10, 3.2, `${anioActual}-04-01`),
                crearCalificacion('TEST-B', 202, 10, 3.1, `${anioActual}-04-05`),
                crearCalificacion('TEST-B', 203, 10, 3.3, `${anioActual}-04-10`),
                crearCalificacion('TEST-B', 204, 10, 3.0, `${anioActual}-04-15`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO C - Evaluación duplicada',
            [
                crearCalificacion('TEST-C', 301, 10, 3.2, `${anioActual}-04-01`),
                crearCalificacion('TEST-C', 302, 10, 3.1, `${anioActual}-04-05`),
                crearCalificacion('TEST-C', 303, 11, 3.3, `${anioActual}-04-10`),
                crearCalificacion('TEST-C', 303, 11, 3.0, `${anioActual}-04-10`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO D - Fuera de 30 días',
            [
                crearCalificacion('TEST-D', 401, 10, 3.2, `${anioActual}-04-01`),
                crearCalificacion('TEST-D', 402, 10, 3.1, `${anioActual}-04-05`),
                crearCalificacion('TEST-D', 403, 11, 3.3, `${anioActual}-04-10`),
                crearCalificacion('TEST-D', 404, 11, 3.0, `${anioActual}-05-20`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO E - Semestres diferentes',
            [
                crearCalificacion('TEST-E', 501, 10, 3.2, `${anioActual}-06-20`),
                crearCalificacion('TEST-E', 502, 10, 3.1, `${anioActual}-06-25`),
                crearCalificacion('TEST-E', 503, 11, 3.3, `${anioActual}-06-28`),
                crearCalificacion('TEST-E', 504, 11, 3.0, `${anioActual}-07-02`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO F - Año anterior',
            [
                crearCalificacion('TEST-F', 601, 10, 3.2, `${anioActual - 1}-04-01`),
                crearCalificacion('TEST-F', 602, 10, 3.1, `${anioActual - 1}-04-05`),
                crearCalificacion('TEST-F', 603, 11, 3.3, `${anioActual - 1}-04-10`),
                crearCalificacion('TEST-F', 604, 11, 3.0, `${anioActual - 1}-04-15`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO G - Quinta evaluación en otra asignatura',
            [
                crearCalificacion('TEST-G', 701, 10, 3.2, `${anioActual}-04-01`),
                crearCalificacion('TEST-G', 702, 10, 3.1, `${anioActual}-04-05`),
                crearCalificacion('TEST-G', 703, 10, 3.3, `${anioActual}-04-10`),
                crearCalificacion('TEST-G', 704, 10, 3.0, `${anioActual}-04-15`),
                crearCalificacion('TEST-G', 705, 11, 3.2, `${anioActual}-04-20`)
            ],
            1
        );

        console.log('\n====================================');
        console.log('TODAS LAS PRUEBAS APROBADAS');
        console.log('====================================');

    } finally {

        alertaRepository.obtenerCalificacionesPorTipo =
            obtenerOriginal;

        await pool.end();
    }
}

main().catch(error => {
    console.error('\nPRUEBA FALLIDA:', error.message);
    process.exitCode = 1;
});
