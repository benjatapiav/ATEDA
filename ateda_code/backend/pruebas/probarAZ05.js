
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
    nota,
    fecha,
    clasificacion
) {

    return {
        estudiante_id: estudianteId,
        asignatura_id:
            clasificacion === 'Troncal' ? 1 : 2,
        asignatura:
            clasificacion === 'Troncal'
                ? 'Matemática'
                : 'Artes',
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

    const resultados = await alertaService.evaluarAZ05();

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

        assert.equal(resultado.regla, 'AZ-05');
        assert.equal(resultado.nivel, 'Azul');
        assert.equal(resultado.calificaciones_id.length, 3);

        assert.equal(
            new Set(resultado.evaluaciones_id).size,
            3,
            'Las evaluaciones deben ser distintas'
        );
    }

    console.log(`APROBADA: ${nombre}`);
}

// ==================================================
// CASOS CONTROLADOS
// ==================================================

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - PRUEBAS CONTROLADAS AZ-05');
    console.log('====================================');

    try {

        // CASO A:
        // Una troncal y dos no troncales.
        await ejecutarPrueba(
            'CASO A - Combinación válida',
            [
                crearCalificacion('TEST-A', 101, 3.2, `${anioActual}-04-10`, 'Troncal'),
                crearCalificacion('TEST-A', 102, 3.1, `${anioActual}-04-15`, 'No troncal'),
                crearCalificacion('TEST-A', 103, 3.3, `${anioActual}-04-20`, 'No troncal')
            ],
            1
        );

        // CASO B:
        // Dos notas provenientes de la misma evaluación.
        await ejecutarPrueba(
            'CASO B - Evaluación no troncal duplicada',
            [
                crearCalificacion('TEST-B', 201, 3.2, `${anioActual}-04-10`, 'Troncal'),
                crearCalificacion('TEST-B', 202, 3.1, `${anioActual}-04-15`, 'No troncal'),
                crearCalificacion('TEST-B', 202, 3.3, `${anioActual}-04-15`, 'No troncal')
            ],
            0
        );

        // CASO C:
        // Calificaciones demasiado separadas.
        await ejecutarPrueba(
            'CASO C - Fuera de 30 días',
            [
                crearCalificacion('TEST-C', 301, 3.2, `${anioActual}-04-01`, 'Troncal'),
                crearCalificacion('TEST-C', 302, 3.1, `${anioActual}-04-15`, 'No troncal'),
                crearCalificacion('TEST-C', 303, 3.3, `${anioActual}-05-20`, 'No troncal')
            ],
            0
        );

        // CASO D:
        // Calificaciones entre dos semestres.
        await ejecutarPrueba(
            'CASO D - Semestres diferentes',
            [
                crearCalificacion('TEST-D', 401, 3.2, `${anioActual}-06-25`, 'Troncal'),
                crearCalificacion('TEST-D', 402, 3.1, `${anioActual}-06-28`, 'No troncal'),
                crearCalificacion('TEST-D', 403, 3.3, `${anioActual}-07-02`, 'No troncal')
            ],
            0
        );

        // CASO E:
        // Evidencias válidas, pero del año anterior.
        await ejecutarPrueba(
            'CASO E - Excluir año anterior',
            [
                crearCalificacion('TEST-E', 501, 3.2, `${anioActual - 1}-04-10`, 'Troncal'),
                crearCalificacion('TEST-E', 502, 3.1, `${anioActual - 1}-04-15`, 'No troncal'),
                crearCalificacion('TEST-E', 503, 3.3, `${anioActual - 1}-04-20`, 'No troncal')
            ],
            0
        );

        // CASO F:
        // Dos conjuntos independientes de evidencias.
        await ejecutarPrueba(
            'CASO F - Dos combinaciones independientes',
            [
                crearCalificacion('TEST-F', 601, 3.2, `${anioActual}-04-01`, 'Troncal'),
                crearCalificacion('TEST-F', 602, 3.1, `${anioActual}-04-05`, 'No troncal'),
                crearCalificacion('TEST-F', 603, 3.3, `${anioActual}-04-10`, 'No troncal'),

                crearCalificacion('TEST-F', 604, 3.0, `${anioActual}-05-20`, 'Troncal'),
                crearCalificacion('TEST-F', 605, 3.2, `${anioActual}-05-25`, 'No troncal'),
                crearCalificacion('TEST-F', 606, 3.1, `${anioActual}-05-30`, 'No troncal')
            ],
            2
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
