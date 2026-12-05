
const alertaRepository = require('../src/repositories/alertaRepository');
const pool = require('../src/config/database');

const anioActual = new Date().getFullYear();

function obtenerPeriodo(fecha) {
    const valor = new Date(fecha);

    return {
        anio: valor.getUTCFullYear(),
        semestre: valor.getUTCMonth() < 6 ? 1 : 2
    };
}

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - DIAGNÓSTICO ACADÉMICO');
    console.log('====================================');

    // Solo consultas SELECT a través del repositorio.
    const [calificaciones, historial] = await Promise.all([
        alertaRepository.obtenerCalificacionesPorTipo(),
        alertaRepository.obtenerHistorialAcademico()
    ]);

    const actuales = calificaciones.filter(registro =>
        obtenerPeriodo(registro.fecha).anio === anioActual
    );

    const troncales = actuales.filter(registro =>
        registro.clasificacion === 'Troncal'
    );

    const noTroncales = actuales.filter(registro =>
        registro.clasificacion === 'No troncal'
    );

    const estudiantes = new Set(
        actuales.map(registro => registro.estudiante_id)
    );

    console.log('\nCALIFICACIONES INFERIORES A 3.5');
    console.table({
        totalHistorico: calificaciones.length,
        totalAnioActual: actuales.length,
        troncales: troncales.length,
        noTroncales: noTroncales.length,
        estudiantesConNotasBajas: estudiantes.size
    });

    console.log('\nDISTRIBUCIÓN POR ASIGNATURA');

    const asignaturas = new Map();

    for (const registro of actuales) {

        const clave = `${registro.asignatura} (${registro.clasificacion})`;

        asignaturas.set(
            clave,
            (asignaturas.get(clave) || 0) + 1
        );
    }

    console.table(
        [...asignaturas.entries()].map(([asignatura, cantidad]) => ({
            asignatura,
            cantidad
        }))
    );

    console.log('\nESTUDIANTES CON NOTAS BAJAS');

    const resumen = new Map();

    for (const registro of actuales) {

        const id = registro.estudiante_id;

        if (!resumen.has(id)) {
            resumen.set(id, {
                estudiante: id,
                troncales: 0,
                noTroncales: 0,
                asignaturasNoTroncales: new Set(),
                evaluacionesNoTroncales: new Set()
            });
        }

        const datos = resumen.get(id);

        if (registro.clasificacion === 'Troncal') {
            datos.troncales++;
        } else {
            datos.noTroncales++;
            datos.asignaturasNoTroncales.add(
                String(registro.asignatura_id)
            );
            datos.evaluacionesNoTroncales.add(
                String(registro.evaluacion_id)
            );
        }
    }

    const candidatos = [...resumen.values()].map(datos => ({
        estudiante: datos.estudiante,
        troncales: datos.troncales,
        noTroncales: datos.noTroncales,
        asignaturasNoTroncales: datos.asignaturasNoTroncales.size,
        evaluacionesNoTroncales: datos.evaluacionesNoTroncales.size
    }));

    console.table(
        candidatos
            .sort((a, b) =>
                (b.troncales + b.noTroncales) -
                (a.troncales + a.noTroncales)
            )
            .slice(0, 15)
    );

    console.log('\nCANDIDATOS PRELIMINARES');

    console.table({
        AZ05: candidatos.filter(datos =>
            datos.troncales >= 1 &&
            datos.evaluacionesNoTroncales >= 2
        ).length,

        AZ06: candidatos.filter(datos =>
            datos.evaluacionesNoTroncales >= 4 &&
            datos.asignaturasNoTroncales >= 2
        ).length
    });

    console.log('\nHISTORIAL PARA AZ-09');

    const historialActual = historial.filter(registro =>
        obtenerPeriodo(registro.fecha).anio === anioActual
    );

    const grupos = new Map();

    for (const registro of historialActual) {

        const periodo = obtenerPeriodo(registro.fecha);

        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, new Set());
        }

        grupos.get(clave).add(String(registro.evaluacion_id));
    }

    console.table({
        registrosHistoricos: historial.length,
        registrosAnioActual: historialActual.length,
        gruposEstudianteAsignaturaSemestre: grupos.size,
        gruposConTresEvaluaciones: [...grupos.values()]
            .filter(evaluaciones => evaluaciones.size >= 3)
            .length
    });

    console.log('\nDiagnóstico finalizado.');
    console.log('No se realizaron operaciones de escritura.');
}

main()
    .catch(error => {
        console.error('ERROR:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await pool.end();
    });
