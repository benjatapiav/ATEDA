
const assert = require('node:assert/strict');

const alertaRepository = require('../src/repositories/alertaRepository');
const alertaService = require('../src/services/alertaService');
const pool = require('../src/config/database');

const obtenerOriginal =
    alertaRepository.obtenerHistorialAcademico;

const anioActual = new Date().getFullYear();

// ==================================================
// CREAR CALIFICACIÓN SIMULADA
// ==================================================

function crearCalificacion(
    estudianteId,
    evaluacionId,
    nota,
    fecha,
    calificacionId = null
) {

    return {
        estudiante_id: estudianteId,
        asignatura_id: 1,
        asignatura: 'Matemática',
        evaluacion_id: evaluacionId,
        calificacion_id:
            calificacionId || `CAL-${evaluacionId}-${nota}`,
        nota,
        fecha
    };
}

// ==================================================
// EJECUTAR PRUEBA
// ==================================================

async function ejecutarPrueba(
    nombre,
    historial,
    cantidadEsperada
) {

    console.log('\n====================================');
    console.log(nombre);
    console.log('====================================');

    alertaRepository.obtenerHistorialAcademico =
        async () => historial;

    const resultados = await alertaService.evaluarAZ09();

    console.log('Registros simulados:', historial.length);
    console.log('Detecciones esperadas:', cantidadEsperada);
    console.log('Detecciones obtenidas:', resultados.length);
    console.log('Resultados:', resultados);

    assert.equal(
        resultados.length,
        cantidadEsperada,
        `${nombre}: cantidad de detecciones incorrecta`
    );

    for (const resultado of resultados) {

        assert.equal(resultado.regla, 'AZ-09');
        assert.equal(resultado.nivel, 'Azul');
        assert.equal(resultado.evaluaciones_id.length, 3);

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
    console.log('ATEDA - PRUEBAS CONTROLADAS AZ-09');
    console.log('====================================');

    try {

        await ejecutarPrueba(
            'CASO A - Descenso consecutivo válido',
            [
                crearCalificacion('TEST-A', 101, 6.5, `${anioActual}-04-01`),
                crearCalificacion('TEST-A', 102, 5.5, `${anioActual}-04-15`),
                crearCalificacion('TEST-A', 103, 4.5, `${anioActual}-05-01`)
            ],
            1
        );

        await ejecutarPrueba(
            'CASO B - Caída insuficiente',
            [
                crearCalificacion('TEST-B', 201, 6.0, `${anioActual}-04-01`),
                crearCalificacion('TEST-B', 202, 5.5, `${anioActual}-04-15`),
                crearCalificacion('TEST-B', 203, 5.0, `${anioActual}-05-01`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO C - Rendimiento no consecutivamente descendente',
            [
                crearCalificacion('TEST-C', 301, 6.0, `${anioActual}-04-01`),
                crearCalificacion('TEST-C', 302, 5.0, `${anioActual}-04-15`),
                crearCalificacion('TEST-C', 303, 5.5, `${anioActual}-05-01`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO D - Semestres diferentes',
            [
                crearCalificacion('TEST-D', 401, 6.5, `${anioActual}-06-15`),
                crearCalificacion('TEST-D', 402, 5.5, `${anioActual}-06-25`),
                crearCalificacion('TEST-D', 403, 4.5, `${anioActual}-07-05`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO E - Año anterior',
            [
                crearCalificacion('TEST-E', 501, 6.5, `${anioActual - 1}-04-01`),
                crearCalificacion('TEST-E', 502, 5.5, `${anioActual - 1}-04-15`),
                crearCalificacion('TEST-E', 503, 4.5, `${anioActual - 1}-05-01`)
            ],
            0
        );

        await ejecutarPrueba(
            'CASO F - Promedio de dos calificaciones',
            [
                crearCalificacion('TEST-F', 601, 6.0, `${anioActual}-04-01`, 'CAL-601-A'),
                crearCalificacion('TEST-F', 601, 7.0, `${anioActual}-04-01`, 'CAL-601-B'),
                crearCalificacion('TEST-F', 602, 5.5, `${anioActual}-04-15`),
                crearCalificacion('TEST-F', 603, 4.5, `${anioActual}-05-01`)
            ],
            1
        );

        await ejecutarPrueba(
            'CASO G - Evitar detecciones superpuestas',
            [
                crearCalificacion('TEST-G', 701, 7.0, `${anioActual}-04-01`),
                crearCalificacion('TEST-G', 702, 6.0, `${anioActual}-04-10`),
                crearCalificacion('TEST-G', 703, 5.0, `${anioActual}-04-20`),
                crearCalificacion('TEST-G', 704, 4.0, `${anioActual}-04-30`)
            ],
            1
        );

        console.log('\n====================================');
        console.log('TODAS LAS PRUEBAS APROBADAS');
        console.log('====================================');

    } finally {

        alertaRepository.obtenerHistorialAcademico =
            obtenerOriginal;

        await pool.end();
    }
}

main().catch(error => {
    console.error('\nPRUEBA FALLIDA:', error.message);
    process.exitCode = 1;
});
