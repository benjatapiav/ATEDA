
'use strict';

const pool = require('../config/database');

async function main() {

    console.log('\n====================================');
    console.log('ATEDA - VERIFICACIÓN DE POSTGRESQL');
    console.log('====================================');

    const tablas = [
        'estudiantes',
        'cursos',
        'matriculas',
        'asignaturas',
        'evaluaciones',
        'calificaciones',
        'asistencia_mensual',
        'observaciones'
    ];

    console.log('\nREGISTROS ACTUALES:');

    for (const tabla of tablas) {

        const resultado = await pool.query(
            `SELECT COUNT(*)::integer AS total FROM "${tabla}"`
        );

        console.log(
            `${tabla}: ${resultado.rows[0].total}`
        );
    }

    console.log('\nCOLUMNAS Y TIPOS DE DATOS:');

    const columnas = await pool.query(`
        SELECT
            table_name,
            column_name,
            data_type,
            character_maximum_length,
            is_nullable,
            column_default,
            is_identity
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = ANY($1::text[])
        ORDER BY table_name, ordinal_position
    `, [tablas]);

    console.table(columnas.rows);

    console.log('\nRESTRICCIONES:');

    const restricciones = await pool.query(`
        SELECT
            c.conrelid::regclass::text AS tabla,
            c.conname AS restriccion,
            c.contype AS tipo,
            pg_get_constraintdef(c.oid) AS definicion
        FROM pg_constraint c
        WHERE c.conrelid = ANY(
            SELECT to_regclass('public.' || nombre)
            FROM unnest($1::text[]) AS nombre
        )
        ORDER BY tabla, tipo, restriccion
    `, [tablas]);

    for (const restriccion of restricciones.rows) {

        console.log('\nTabla:', restriccion.tabla);
        console.log('Restricción:', restriccion.restriccion);
        console.log('Tipo:', restriccion.tipo);
        console.log('Definición:', restriccion.definicion);
    }

    console.log('\nESTADOS DE MATRÍCULA:');

    const estados = await pool.query(`
        SELECT
            estado_anio,
            COUNT(*)::integer AS cantidad
        FROM matriculas
        GROUP BY estado_anio
        ORDER BY estado_anio
    `);

    console.table(estados.rows);

    console.log('\nCURSOS REGISTRADOS:');

    const cursos = await pool.query(`
        SELECT curso_id, anio, curso, seccion
        FROM cursos
        ORDER BY anio, curso
    `);

    console.table(cursos.rows);

    console.log('\nASIGNATURAS REGISTRADAS:');

    const asignaturas = await pool.query(`
        SELECT asignatura_id, nombre
        FROM asignaturas
        ORDER BY asignatura_id
    `);

    console.table(asignaturas.rows);

    console.log('\nVerificación finalizada.');
    console.log('No se modificaron registros.');
}

main()
    .catch(error => {
        console.error('ERROR:', error.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
