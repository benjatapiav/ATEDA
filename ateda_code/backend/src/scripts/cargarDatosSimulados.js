
'use strict';

const pool = require('../config/database');

const {
    generarEstudiantes,
    asignarTrayectorias,
    generarMatriculas,
    generarEvaluaciones,
    combinarEvaluaciones,
    generarCalificaciones,
    generarAsistencia,
    generarObservaciones,
    validarDatos
} = require('./generarDatosSimulados');

const CONFIRMAR = process.argv.includes('--confirmar');

const CANTIDADES_INICIALES = {
    estudiantes: 12,
    matriculas: 36,
    evaluaciones: 40,
    calificaciones: 436,
    asistencia_mensual: 336,
    observaciones: 72
};

const CANTIDADES_NUEVAS = {
    estudiantes: 318,
    matriculas: 867,
    evaluaciones: 360,
    calificaciones: 10404,
    asistencia_mensual: 8034,
    observaciones: 1734
};

// Inserta registros en bloques para evitar consultas
// excesivamente grandes y mantener una sola transacción.
async function insertarBloques(cliente, tabla, columnas, registros) {

    const TAMANO_BLOQUE = 250;

    for (let inicio = 0; inicio < registros.length; inicio += TAMANO_BLOQUE) {

        const bloque = registros.slice(
            inicio,
            inicio + TAMANO_BLOQUE
        );

        const valores = [];
        const grupos = [];

        for (const registro of bloque) {

            const parametros = columnas.map(columna => {
                valores.push(registro[columna] ?? null);
                return `$${valores.length}`;
            });

            grupos.push(`(${parametros.join(', ')})`);
        }

        const consulta = `
            INSERT INTO ${tabla}
                (${columnas.join(', ')})
            VALUES ${grupos.join(', ')}
        `;

        await cliente.query(consulta, valores);
    }

    console.log(`${tabla}: ${registros.length} insertados`);
}

async function contar(cliente, tabla) {

    const resultado = await cliente.query(
        `SELECT COUNT(*)::integer AS total FROM ${tabla}`
    );

    return resultado.rows[0].total;
}

async function verificarEstadoInicial(cliente) {

    for (const [tabla, esperado] of Object.entries(
        CANTIDADES_INICIALES
    )) {

        const actual = await contar(cliente, tabla);

        if (actual !== esperado) {
            throw new Error(
                `La tabla ${tabla} tiene ${actual} registros; ` +
                `se esperaban ${esperado}. Se cancela la carga.`
            );
        }
    }

    const resultado = await cliente.query(`
        SELECT COUNT(*)::integer AS total
        FROM estudiantes
        WHERE estudiante_id LIKE 'EST%'
          AND estudiante_id <> ALL(
              ARRAY[
                  'EST001','EST002','EST003','EST004',
                  'EST005','EST006','EST007','EST008',
                  'EST009','EST010','EST011','EST012'
              ]
        )
    `);

    if (resultado.rows[0].total !== 0) {
        throw new Error(
            'Existen estudiantes adicionales con identificadores EST.'
        );
    }

    console.log('Estado inicial de PostgreSQL: correcto.');
}

async function cargarCursos(cliente, matriculas) {

    const claves = new Set();

    for (const matricula of matriculas) {
        claves.add(
            JSON.stringify([
                matricula.anio,
                matricula.curso,
                matricula.seccion
            ])
        );
    }

    for (const clave of claves) {

        const [anio, curso, seccion] = JSON.parse(clave);

        await cliente.query(`
            INSERT INTO cursos (anio, curso, seccion)
            VALUES ($1, $2, $3)
            ON CONFLICT (anio, curso, seccion)
            DO NOTHING
        `, [anio, curso, seccion]);
    }

    const resultado = await cliente.query(`
        SELECT curso_id, anio, curso, seccion
        FROM cursos
    `);

    const mapa = new Map();

    for (const fila of resultado.rows) {

        const clave = JSON.stringify([
            fila.anio,
            fila.curso,
            fila.seccion
        ]);

        mapa.set(clave, fila.curso_id);
    }

    console.log('Cursos históricos disponibles:', mapa.size);

    return mapa;
}

async function cargarAsignaturas(cliente) {

    const resultado = await cliente.query(`
        SELECT asignatura_id, nombre
        FROM asignaturas
    `);

    return new Map(
        resultado.rows.map(fila => [
            fila.nombre,
            fila.asignatura_id
        ])
    );
}

async function verificarResultado(cliente) {

    console.log('\nVERIFICACIÓN DE RESULTADOS:');

    for (const [tabla, cantidadNueva] of Object.entries(
        CANTIDADES_NUEVAS
    )) {

        const esperado =
            CANTIDADES_INICIALES[tabla] + cantidadNueva;

        const actual = await contar(cliente, tabla);

        console.log(`${tabla}: ${actual} / ${esperado}`);

        if (actual !== esperado) {
            throw new Error(
                `Cantidad incorrecta en ${tabla}.`
            );
        }
    }

    const originales = await cliente.query(`
        SELECT COUNT(*)::integer AS total
        FROM estudiantes
        WHERE estudiante_id = ANY($1::text[])
    `, [
        Array.from(
            { length: 12 },
            (_, indice) =>
                `EST${String(indice + 1).padStart(3, '0')}`
        )
    ]);

    if (originales.rows[0].total !== 12) {
        throw new Error(
            'No se encontraron los 12 estudiantes originales.'
        );
    }

    console.log('Los 12 estudiantes originales siguen presentes.');
}

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - CARGA DE DATOS SIMULADOS');
    console.log('====================================');

    console.log(
        CONFIRMAR
            ? 'MODO: CARGA DEFINITIVA'
            : 'MODO: PRUEBA CON ROLLBACK'
    );

    const cliente = await pool.connect();

    let transaccionAbierta = false;

    try {

        await cliente.query('BEGIN');
        transaccionAbierta = true;

        // Impide que otra carga simultánea utilice
        // este mismo proceso mientras dura la transacción.
        await cliente.query(
            'SELECT pg_advisory_xact_lock(20261107, 330)'
        );

        await verificarEstadoInicial(cliente);

        // ------------------------------------------
        // GENERAR DATOS
        // ------------------------------------------

        const estudiantes = generarEstudiantes();

        asignarTrayectorias(estudiantes);

        const matriculas = generarMatriculas(estudiantes);

        const evaluacionesPlanificadas =
            generarEvaluaciones(matriculas);

        const resultadoExistentes = await cliente.query(`
            SELECT
                evaluacion_id,
                anio,
                curso,
                asignatura,
                fecha,
                tipo,
                titulo
            FROM evaluaciones
            ORDER BY anio, curso, asignatura, fecha
        `);

        const resultadoEvaluaciones = combinarEvaluaciones(
            evaluacionesPlanificadas,
            resultadoExistentes.rows
        );

        const calificaciones = generarCalificaciones(
            estudiantes,
            matriculas,
            resultadoEvaluaciones.todas
        );

        const asistencias = generarAsistencia(
            estudiantes,
            matriculas
        );

        const observaciones = generarObservaciones(
            estudiantes,
            matriculas
        );

        const validacion = validarDatos(
            estudiantes,
            matriculas
        );

        if (!validacion.correcto) {
            throw new Error(
                validacion.errores.join('\n')
            );
        }

        const conjuntos = {
            estudiantes,
            matriculas,
            evaluaciones: resultadoEvaluaciones.nuevas,
            calificaciones,
            asistencia_mensual: asistencias,
            observaciones
        };

        for (const [tabla, registros] of Object.entries(
            conjuntos
        )) {

            if (registros.length !== CANTIDADES_NUEVAS[tabla]) {
                throw new Error(
                    `Cantidad generada incorrecta en ${tabla}: ` +
                    registros.length
                );
            }
        }

        console.log('\nGeneración validada.');

        // ------------------------------------------
        // ESTUDIANTES
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'estudiantes',
            [
                'estudiante_id',
                'nombres',
                'apellido_paterno',
                'apellido_materno',
                'fecha_nacimiento',
                'perfil_simulacion'
            ],
            estudiantes.map(estudiante => ({
                ...estudiante,
                perfil_simulacion:
                    estudiante.perfil_academico
            }))
        );

        // ------------------------------------------
        // CURSOS Y ASIGNATURAS
        // ------------------------------------------

        const cursos = await cargarCursos(
            cliente,
            matriculas
        );

        const asignaturas = await cargarAsignaturas(cliente);

        function obtenerCurso(anio, curso) {

            const clave = JSON.stringify([
                anio,
                curso,
                'A'
            ]);

            const id = cursos.get(clave);

            if (!id) {
                throw new Error(
                    `Curso inexistente: ${clave}`
                );
            }

            return id;
        }

        function obtenerAsignatura(nombre) {

            const id = asignaturas.get(nombre);

            if (!id) {
                throw new Error(
                    `Asignatura inexistente: ${nombre}`
                );
            }

            return id;
        }

        // ------------------------------------------
        // MATRÍCULAS
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'matriculas',
            [
                'matricula_id',
                'estudiante_id',
                'anio',
                'curso',
                'seccion',
                'estado_anio',
                'curso_id'
            ],
            matriculas.map(matricula => ({
                ...matricula,
                curso_id: obtenerCurso(
                    matricula.anio,
                    matricula.curso
                )
            }))
        );

        // ------------------------------------------
        // EVALUACIONES NUEVAS
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'evaluaciones',
            [
                'evaluacion_id',
                'anio',
                'curso',
                'asignatura',
                'fecha',
                'tipo',
                'titulo',
                'curso_id',
                'asignatura_id'
            ],
            resultadoEvaluaciones.nuevas.map(evaluacion => ({
                ...evaluacion,
                curso_id: obtenerCurso(
                    evaluacion.anio,
                    evaluacion.curso
                ),
                asignatura_id: obtenerAsignatura(
                    evaluacion.asignatura
                )
            }))
        );

        // ------------------------------------------
        // CALIFICACIONES
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'calificaciones',
            [
                'calificacion_id',
                'estudiante_id',
                'evaluacion_id',
                'nota'
            ],
            calificaciones
        );

        // ------------------------------------------
        // ASISTENCIA
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'asistencia_mensual',
            [
                'asistencia_id',
                'estudiante_id',
                'anio',
                'mes',
                'dias_clase',
                'dias_presentes',
                'dias_ausentes',
                'ausencias_justificadas'
            ],
            asistencias
        );

        // ------------------------------------------
        // OBSERVACIONES
        // ------------------------------------------

        await insertarBloques(
            cliente,
            'observaciones',
            [
                'observacion_id',
                'estudiante_id',
                'fecha',
                'dimension',
                'caracter',
                'texto',
                'autor_rol'
            ],
            observaciones
        );

        await verificarResultado(cliente);

        if (CONFIRMAR) {

            await cliente.query('COMMIT');
            transaccionAbierta = false;

            console.log('\nCARGA CONFIRMADA.');
            console.log('Los registros quedaron guardados.');

        } else {

            await cliente.query('ROLLBACK');
            transaccionAbierta = false;

            console.log('\nPRUEBA COMPLETADA.');
            console.log('ROLLBACK ejecutado.');
            console.log('No se conservaron las inserciones.');
        }

    } catch (error) {

        if (transaccionAbierta) {
            await cliente.query('ROLLBACK');
            transaccionAbierta = false;
        }

        console.error('\nCARGA CANCELADA:', error.message);

        process.exitCode = 1;

    } finally {

        cliente.release();
        await pool.end();
    }
}

main().catch(error => {
    console.error('Error inesperado:', error.message);
    process.exitCode = 1;
});
