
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
    console.log('ATEDA - DIAGNÓSTICO AZ-02');
    console.log('====================================');

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    // ==================================================
    // 1. AGRUPAR CALIFICACIONES POR EVALUACIÓN
    // ==================================================

    const evaluaciones = new Map();

    for (const registro of historial) {

        const periodo = obtenerPeriodo(registro.fecha);

        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            registro.evaluacion_id
        ].join('|');

        if (!evaluaciones.has(clave)) {

            evaluaciones.set(clave, {
                estudiante_id: registro.estudiante_id,
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                anio: periodo.anio,
                semestre: periodo.semestre,
                notas: []
            });
        }

        const nota = Number(registro.nota);

        if (Number.isFinite(nota)) {
            evaluaciones.get(clave).notas.push(nota);
        }
    }

    // ==================================================
    // 2. CALCULAR PROMEDIOS POR EVALUACIÓN
    // ==================================================

    const semestres = new Map();

    for (const evaluacion of evaluaciones.values()) {

        if (evaluacion.notas.length === 0) {
            continue;
        }

        const promedioEvaluacion =
            evaluacion.notas.reduce(
                (total, nota) => total + nota,
                0
            ) / evaluacion.notas.length;

        const clave = [
            evaluacion.estudiante_id,
            evaluacion.asignatura_id,
            evaluacion.anio,
            evaluacion.semestre
        ].join('|');

        if (!semestres.has(clave)) {

            semestres.set(clave, {
                estudiante_id: evaluacion.estudiante_id,
                asignatura: evaluacion.asignatura,
                asignatura_id: evaluacion.asignatura_id,
                anio: evaluacion.anio,
                semestre: evaluacion.semestre,
                promedios: []
            });
        }

        semestres.get(clave).promedios.push(
            promedioEvaluacion
        );
    }

    // ==================================================
    // 3. CALCULAR PROMEDIOS SEMESTRALES
    // ==================================================

    const grupos = new Map();

    for (const semestre of semestres.values()) {

        const promedio =
            semestre.promedios.reduce(
                (total, nota) => total + nota,
                0
            ) / semestre.promedios.length;

        const clave = [
            semestre.estudiante_id,
            semestre.asignatura_id
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, []);
        }

        grupos.get(clave).push({
            ...semestre,
            promedio,
            evaluaciones: semestre.promedios.length
        });
    }

    // ==================================================
    // 4. COMPARAR SEMESTRES CONSECUTIVOS
    // ==================================================

    const comparaciones = [];

    for (const registros of grupos.values()) {

        registros.sort((a, b) =>
            (a.anio * 2 + a.semestre) -
            (b.anio * 2 + b.semestre)
        );

        for (let i = 1; i < registros.length; i++) {

            const anterior = registros[i - 1];
            const actual = registros[i];

            const periodoAnterior =
                anterior.anio * 2 + anterior.semestre;

            const periodoActual =
                actual.anio * 2 + actual.semestre;

            // Solo comparar semestres consecutivos.
            if (periodoActual - periodoAnterior !== 1) {
                continue;
            }

            // Solo estudiar disminuciones que terminan
            // durante el año escolar actual.
            if (actual.anio !== anioActual) {
                continue;
            }

            const caida =
                anterior.promedio - actual.promedio;

            comparaciones.push({
                estudiante: actual.estudiante_id,
                asignatura: actual.asignatura,
                periodoAnterior:
                    `${anterior.anio}-S${anterior.semestre}`,
                periodoActual:
                    `${actual.anio}-S${actual.semestre}`,
                evaluacionesAnterior:
                    anterior.evaluaciones,
                evaluacionesActual:
                    actual.evaluaciones,
                promedioAnterior:
                    Number(anterior.promedio.toFixed(2)),
                promedioActual:
                    Number(actual.promedio.toFixed(2)),
                caida: Number(caida.toFixed(2))
            });
        }
    }

    // ==================================================
    // 5. MOSTRAR RESULTADOS
    // ==================================================

    const disminuciones = comparaciones
        .filter(registro => registro.caida > 0)
        .sort((a, b) => b.caida - a.caida);

    console.log('\nRESUMEN');

    console.table({
        registrosAcademicos: historial.length,
        evaluacionesDistintas: evaluaciones.size,
        gruposSemestrales: semestres.size,
        comparacionesConsecutivas: comparaciones.length,
        comparacionesConDisminucion: disminuciones.length,
        disminucionesDeAlMenos1_5:
            disminuciones.filter(
                registro => registro.caida >= 1.5
            ).length
    });

    console.log('\nMAYORES DISMINUCIONES');

    console.table(disminuciones.slice(0, 20));

    console.log('\nDISTRIBUCIÓN DE DISMINUCIONES');

    console.table({
        menorA0_5: disminuciones.filter(
            registro => registro.caida < 0.5
        ).length,
        entre0_5y1_0: disminuciones.filter(
            registro =>
                registro.caida >= 0.5 &&
                registro.caida < 1.0
        ).length,
        entre1_0y1_5: disminuciones.filter(
            registro =>
                registro.caida >= 1.0 &&
                registro.caida < 1.5
        ).length,
        desde1_5: disminuciones.filter(
            registro => registro.caida >= 1.5
        ).length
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
