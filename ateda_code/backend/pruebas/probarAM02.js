
const assert = require('node:assert/strict');
const alertaRepository = require('../src/repositories/alertaRepository');
const { evaluarAM02 } = require('../src/services/alertaService');

const ANIO = new Date().getFullYear();

const obtenerHistorialOriginal =
    alertaRepository.obtenerHistorialAcademico;

const crearHistorial = (
    notas,
    estudiante = 'EST001',
    asignatura = 'MAT',
    anio = ANIO,
    mes = 8
) => notas.map((nota, indice) => ({
    estudiante_id: estudiante,
    asignatura_id: asignatura,
    asignatura: asignatura === 'MAT'
        ? 'Matemática'
        : 'Lenguaje',
    evaluacion_id: `${estudiante}-${asignatura}-E${indice + 1}`,
    calificacion_id: `${estudiante}-${asignatura}-C${indice + 1}`,
    nota,
    fecha: `${anio}-${String(mes).padStart(2, '0')}-${String(indice + 1).padStart(2, '0')}`
}));

const crearAZ09 = (
    estudiante = 'EST001',
    asignatura = 'MAT',
    inicio = 1
) => ({
    estudiante_id: estudiante,
    regla: 'AZ-09',
    nivel: 'Azul',
    evaluaciones_id: [
        `${estudiante}-${asignatura}-E${inicio}`,
        `${estudiante}-${asignatura}-E${inicio + 1}`,
        `${estudiante}-${asignatura}-E${inicio + 2}`
    ],
    fecha: `${ANIO}-08-03`
});

const ejecutar = async () => {

    let aprobadas = 0;

    const probar = async (
        nombre,
        historial,
        detecciones,
        verificar
    ) => {

        alertaRepository.obtenerHistorialAcademico =
            async () => historial;

        const resultados = await evaluarAM02(detecciones);

        verificar(resultados);

        aprobadas++;
        console.log(`APROBADA: ${nombre}`);
    };

    try {

        await probar(
            '01. Descenso válido de cuatro evaluaciones',
            crearHistorial([6.5, 5.5, 4.8, 3.9]),
            [crearAZ09()],
            resultado => {
                assert.equal(resultado.length, 1);
                assert.equal(resultado[0].regla, 'AM-02');
                assert.equal(resultado[0].evaluaciones_id.length, 4);
            }
        );

        await probar(
            '02. Caída acumulada exactamente 2.0',
            crearHistorial([6.0, 5.3, 4.7, 4.0]),
            [crearAZ09()],
            resultado => assert.equal(resultado.length, 1)
        );

        await probar(
            '03. Caída acumulada inferior a 2.0',
            crearHistorial([6.0, 5.3, 4.7, 4.1]),
            [crearAZ09()],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '04. Cuarta evaluación sin descenso',
            crearHistorial([6.5, 5.5, 4.8, 4.8]),
            [crearAZ09()],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '05. Solamente tres evaluaciones',
            crearHistorial([6.5, 5.5, 4.8]),
            [crearAZ09()],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '06. Sin antecedente AZ-09',
            crearHistorial([6.5, 5.5, 4.8, 3.9]),
            [],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '07. No mezclar estudiantes',
            crearHistorial([6.5, 5.5, 4.8, 3.9], 'EST002'),
            [crearAZ09('EST001')],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '08. No mezclar asignaturas',
            crearHistorial([6.5, 5.5, 4.8, 3.9], 'EST001', 'LEN'),
            [crearAZ09('EST001', 'MAT')],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '09. Excluir evaluaciones de otro año',
            crearHistorial([6.5, 5.5, 4.8, 3.9], 'EST001', 'MAT', ANIO - 1),
            [crearAZ09()],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '10. Dos estudiantes con agravamiento',
            [
                ...crearHistorial([6.5, 5.5, 4.8, 3.9], 'EST001'),
                ...crearHistorial([6.0, 5.0, 4.3, 3.8], 'EST002')
            ],
            [
                crearAZ09('EST001'),
                crearAZ09('EST002')
            ],
            resultado => {
                assert.equal(resultado.length, 2);
                assert.deepEqual(
                    new Set(resultado.map(d => d.estudiante_id)),
                    new Set(['EST001', 'EST002'])
                );
            }
        );

        await probar(
            '11. No duplicar episodio AZ-09',
            crearHistorial([6.5, 5.5, 4.8, 3.9]),
            [crearAZ09(), crearAZ09()],
            resultado => assert.equal(resultado.length, 1)
        );

        await probar(
            '12. No reutilizar evaluaciones',
            crearHistorial([7.0, 6.0, 5.0, 4.0, 3.0]),
            [
                crearAZ09('EST001', 'MAT', 1),
                crearAZ09('EST001', 'MAT', 2)
            ],
            resultado => assert.equal(resultado.length, 1)
        );

        // Evaluación con dos calificaciones.
        const historialMultiple =
            crearHistorial([6.5, 5.5, 4.8, 3.9]);

        historialMultiple.push({
            ...historialMultiple[3],
            calificacion_id: 'CAL-ADICIONAL',
            nota: 3.7
        });

        await probar(
            '13. Promediar calificaciones de una evaluación',
            historialMultiple,
            [crearAZ09()],
            resultado => {
                assert.equal(resultado.length, 1);
                assert.equal(resultado[0].evaluaciones_id.length, 4);
                assert.equal(resultado[0].calificaciones_id.length, 5);
            }
        );

        await probar(
            '14. Ignorar detecciones de otra regla',
            crearHistorial([6.5, 5.5, 4.8, 3.9]),
            [{ ...crearAZ09(), regla: 'AZ-03' }],
            resultado => assert.equal(resultado.length, 0)
        );

        await probar(
            '15. Rechazar AZ-09 con evaluaciones repetidas',
            crearHistorial([6.5, 5.5, 4.8, 3.9]),
            [{
                ...crearAZ09(),
                evaluaciones_id: [
                    'EST001-MAT-E1',
                    'EST001-MAT-E2',
                    'EST001-MAT-E2'
                ]
            }],
            resultado => assert.equal(resultado.length, 0)
        );

        await assert.rejects(
            () => evaluarAM02(null),
            TypeError
        );

        aprobadas++;
        console.log('APROBADA: 16. Entrada inválida');

        console.log('\n====================================');
        console.log(`AM-02: ${aprobadas}/16 PRUEBAS APROBADAS`);
        console.log('====================================');

    } finally {

        alertaRepository.obtenerHistorialAcademico =
            obtenerHistorialOriginal;
    }
};

ejecutar().catch(error => {
    console.error('\nPRUEBA AM-02 FALLIDA');
    console.error(error);
    process.exitCode = 1;
});
