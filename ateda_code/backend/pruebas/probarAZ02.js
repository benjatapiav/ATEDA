
const assert = require('node:assert/strict');

const alertaRepository = require('../src/repositories/alertaRepository');
const alertaService = require('../src/services/alertaService');
const pool = require('../src/config/database');

// ==================================================
// CONFIGURACIÓN
// ==================================================

const obtenerHistorialOriginal =
    alertaRepository.obtenerHistorialAcademico;

const anioActual = new Date().getFullYear();

// ==================================================
// CREAR CALIFICACIONES SIMULADAS
// ==================================================

function crearCalificacion(
    estudianteId,
    asignaturaId,
    evaluacionId,
    nota,
    fecha
) {
    return {
        estudiante_id: estudianteId,
        asignatura_id: asignaturaId,
        asignatura: 'Matemática',
        evaluacion_id: evaluacionId,
        calificacion_id: `CAL-${evaluacionId}`,
        nota,
        fecha
    };
}

// ==================================================
// DIAGNÓSTICO DE FECHAS Y SEMESTRES
// ==================================================

function diagnosticarHistorial(historial) {

    console.log('\nDIAGNÓSTICO DE PERÍODOS');

    console.log('Año actual:', anioActual);
    console.log('Tipo de año actual:', typeof anioActual);

    for (const registro of historial) {

        const fecha = new Date(registro.fecha);

        const periodo = {
            anio: fecha.getFullYear(),
            semestre: fecha.getMonth() + 1 <= 6 ? 1 : 2
        };

        console.log({
            estudiante: registro.estudiante_id,
            nota: registro.nota,
            fecha: registro.fecha,
            periodo,
            tipoAnio: typeof periodo.anio,
            coincideAnioActual: periodo.anio === anioActual
        });
    }
}

// ==================================================
// EJECUTAR PRUEBA CONTROLADA
// ==================================================

async function ejecutarPrueba(
    nombre,
    historial,
    cantidadEsperada
) {

    console.log('\n====================================');
    console.log(nombre);
    console.log('====================================');

    // Sustituir temporalmente la consulta del repositorio.
    alertaRepository.obtenerHistorialAcademico = async () => {

        console.log(
            '>>> AZ-02 ESTÁ UTILIZANDO EL HISTORIAL SIMULADO'
        );

        return historial;
    };

    // Mostrar fechas y semestres de los datos simulados.
    diagnosticarHistorial(historial);

    // Ejecutar la función real de AZ-02.
    const resultados = await alertaService.evaluarAZ02();

    console.log('\nRESULTADOS');
    console.log('Registros entregados:', historial.length);
    console.log('Detecciones esperadas:', cantidadEsperada);
    console.log('Detecciones obtenidas:', resultados.length);

    console.dir(resultados, { depth: 5 });

    // Comprobar el resultado.
    assert.equal(
        resultados.length,
        cantidadEsperada,
        `${nombre}: cantidad de detecciones incorrecta`
    );

    console.log('\nAPROBADA:', nombre);
}

// ==================================================
// CASOS DE PRUEBA
// ==================================================

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - PRUEBAS CONTROLADAS AZ-02');
    console.log('====================================');

    // CASO A:
    // Promedio anterior 6.3 y nota actual 3.2.
    // Debe generar una detección.

    await ejecutarPrueba(
        'CASO A - Caída importante de rendimiento',
        [
            crearCalificacion(
                'TEST-A', 1, 101, 6.2,
                `${anioActual}-04-10`
            ),
            crearCalificacion(
                'TEST-A', 1, 102, 6.4,
                `${anioActual}-05-10`
            ),
            crearCalificacion(
                'TEST-A', 1, 103, 3.2,
                `${anioActual}-08-10`
            )
        ],
        1
    );

    // CASO B:
    // Promedio anterior 5.8 y nota actual 3.2.
    // No debe generar detecciones.

    await ejecutarPrueba(
        'CASO B - Promedio anterior insuficiente',
        [
            crearCalificacion(
                'TEST-B', 1, 201, 5.7,
                `${anioActual}-04-10`
            ),
            crearCalificacion(
                'TEST-B', 1, 202, 5.9,
                `${anioActual}-05-10`
            ),
            crearCalificacion(
                'TEST-B', 1, 203, 3.2,
                `${anioActual}-08-10`
            )
        ],
        0
    );

    // CASO C:
    // Segundo semestre del año anterior
    // comparado con primer semestre del año actual.
    // Debe generar una detección.

    await ejecutarPrueba(
        'CASO C - Comparación entre años escolares',
        [
            crearCalificacion(
                'TEST-C', 1, 301, 6.3,
                `${anioActual - 1}-08-10`
            ),
            crearCalificacion(
                'TEST-C', 1, 302, 6.5,
                `${anioActual - 1}-10-10`
            ),
            crearCalificacion(
                'TEST-C', 1, 303, 3.1,
                `${anioActual}-04-10`
            )
        ],
        1
    );

    // CASO D:
    // La nota crítica pertenece al año anterior.
    // No debe generar detecciones.

    await ejecutarPrueba(
        'CASO D - Excluir detecciones históricas',
        [
            crearCalificacion(
                'TEST-D', 1, 401, 6.4,
                `${anioActual - 2}-04-10`
            ),
            crearCalificacion(
                'TEST-D', 1, 402, 3.1,
                `${anioActual - 1}-08-10`
            )
        ],
        0
    );

    console.log('\n====================================');
    console.log('TODAS LAS PRUEBAS APROBADAS');
    console.log('====================================');
}

// ==================================================
// EJECUCIÓN Y CIERRE
// ==================================================

main()
    .catch(error => {

        console.error('\nPRUEBA FALLIDA:', error.message);

        process.exitCode = 1;
    })
    .finally(async () => {

        // Restaurar la consulta original.
        alertaRepository.obtenerHistorialAcademico =
            obtenerHistorialOriginal;

        // Cerrar la conexión de PostgreSQL.
        await pool.end();
    });
