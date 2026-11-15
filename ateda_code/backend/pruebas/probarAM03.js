const assert = require('node:assert/strict');

const alertaRepository =
    require('../src/repositories/alertaRepository');

const alertaService =
    require('../src/services/alertaService');

// ==================================================
// PRUEBAS AISLADAS AM-03
// ==================================================

const anio = new Date().getFullYear();

const fecha = (mes, dia) =>
    `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

const historial = [
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA001',
        calificacion_id: 'CAL001',
        asignatura_id: 'MAT',
        asignatura: 'Matemática'
    },
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA002',
        calificacion_id: 'CAL002',
        asignatura_id: 'LEN',
        asignatura: 'Lenguaje'
    },
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA003',
        calificacion_id: 'CAL003',
        asignatura_id: 'HIS',
        asignatura: 'Historia'
    },
    {
        estudiante_id: 'EST002',
        evaluacion_id: 'EVA004',
        calificacion_id: 'CAL004',
        asignatura_id: 'MAT',
        asignatura: 'Matemática'
    },
    {
        estudiante_id: 'EST002',
        evaluacion_id: 'EVA005',
        calificacion_id: 'CAL005',
        asignatura_id: 'LEN',
        asignatura: 'Lenguaje'
    },

    // ==================================================
    // EVIDENCIAS PARA PRUEBAS DE RECURRENCIA
    // ==================================================

    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA006',
        calificacion_id: 'CAL006',
        asignatura_id: 'MAT',
        asignatura: 'Matemática'
    },
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA007',
        calificacion_id: 'CAL007',
        asignatura_id: 'LEN',
        asignatura: 'Lenguaje'
    },
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA008',
        calificacion_id: 'CAL008',
        asignatura_id: 'MAT',
        asignatura: 'Matemática'
    },
    {
        estudiante_id: 'EST001',
        evaluacion_id: 'EVA009',
        calificacion_id: 'CAL009',
        asignatura_id: 'LEN',
        asignatura: 'Lenguaje'
    },

    // Misma evaluación utilizada por otro estudiante.
    // Permite comprobar el índice compuesto.
    {
        estudiante_id: 'EST002',
        evaluacion_id: 'EVA001',
        calificacion_id: 'CAL010',
        asignatura_id: 'MAT',
        asignatura: 'Matemática'
    }
];

const deteccion = (
    estudiante,
    regla,
    evaluacion,
    calificacion,
    fechaDeteccion
) => ({
    estudiante_id: estudiante,
    regla,
    nivel: 'Azul',
    evaluacion_id: evaluacion,
    calificacion_id: calificacion,
    fecha: fechaDeteccion
});

const ejecutarPruebas = async () => {

    const obtenerOriginal =
        alertaRepository.obtenerHistorialAcademico;

    alertaRepository.obtenerHistorialAcademico =
        async () => historial;

    let aprobadas = 0;

    const probar = async (
        nombre,
        datos,
        esperado,
        validarAdicional = null
    ) => {

        const resultados =
            await alertaService.evaluarAM03(datos);

        assert.equal(
            resultados.length,
            esperado,
            `Cantidad incorrecta en ${nombre}`
        );

        for (const resultado of resultados) {

            assert.equal(resultado.regla, 'AM-03');
            assert.equal(resultado.nivel, 'Amarillo');

            assert.equal(
                resultado.asignaturas_id.length,
                2
            );

            assert.equal(
                new Set(resultado.asignaturas_id).size,
                2
            );

            assert.ok(
                resultado.evaluaciones_id.length >= 2
            );
        }

        if (validarAdicional) {
            validarAdicional(resultados);
        }

        aprobadas++;

        console.log(`APROBADO: ${nombre}`);
    };

    const mat = (dia = 5) =>
        deteccion(
            'EST001',
            'AZ-01',
            'EVA001',
            'CAL001',
            fecha(5, dia)
        );

    const len = (mes = 5, dia = 20) =>
        deteccion(
            'EST001',
            'AZ-09',
            'EVA002',
            'CAL002',
            fecha(mes, dia)
        );

    const his = (dia = 25) =>
        deteccion(
            'EST001',
            'AZ-02',
            'EVA003',
            'CAL003',
            fecha(5, dia)
        );

    const matNueva = (mes, dia) =>
        deteccion(
            'EST001',
            'AZ-01',
            'EVA006',
            'CAL006',
            fecha(mes, dia)
        );

    const lenNueva = (mes, dia) =>
        deteccion(
            'EST001',
            'AZ-01',
            'EVA007',
            'CAL007',
            fecha(mes, dia)
        );

    const matTercera = (mes, dia) =>
        deteccion(
            'EST001',
            'AZ-01',
            'EVA008',
            'CAL008',
            fecha(mes, dia)
        );

    const lenTercera = (mes, dia) =>
        deteccion(
            'EST001',
            'AZ-01',
            'EVA009',
            'CAL009',
            fecha(mes, dia)
        );

    try {

        // ==================================================
        // PRUEBAS ORIGINALES A - J
        // ==================================================

        await probar(
            'CASO A - Dos troncales dentro de 30 días',
            [mat(), len()],
            1
        );

        await probar(
            'CASO B - Una sola asignatura',
            [mat(), mat(15)],
            0
        );

        await probar(
            'CASO C - Más de 30 días',
            [mat(), len(6, 10)],
            0
        );

        await probar(
            'CASO D - Exactamente 30 días',
            [mat(), len(6, 4)],
            1
        );

        await probar(
            'CASO E - Tres asignaturas diferentes',
            [mat(), len(), his()],
            3
        );

        await probar(
            'CASO F - Estudiantes diferentes',
            [
                mat(),
                deteccion(
                    'EST002',
                    'AZ-01',
                    'EVA005',
                    'CAL005',
                    fecha(5, 20)
                )
            ],
            0
        );

        await probar(
            'CASO G - Regla no académica',
            [
                mat(),
                deteccion(
                    'EST001',
                    'AZ-07',
                    'EVA002',
                    'CAL002',
                    fecha(5, 20)
                )
            ],
            0
        );

        await probar(
            'CASO H - Evidencia sin correspondencia',
            [
                mat(),
                deteccion(
                    'EST001',
                    'AZ-01',
                    'EVA999',
                    'CAL999',
                    fecha(5, 20)
                )
            ],
            0
        );

        await probar(
            'CASO I - Misma pareja repetida',
            [mat(), len(), mat(10)],
            1
        );

        await probar(
            'CASO J - Detección con dos asignaturas',
            [
                mat(),
                {
                    estudiante_id: 'EST001',
                    regla: 'AZ-03',
                    nivel: 'Azul',
                    evaluaciones_id: [
                        'EVA002',
                        'EVA003'
                    ],
                    calificaciones_id: [
                        'CAL002',
                        'CAL003'
                    ],
                    fecha: fecha(5, 20)
                }
            ],
            0
        );

        // ==================================================
        // PRUEBAS NUEVAS K - O
        // ==================================================

        await probar(
            'CASO K - Dos episodios separados por meses',
            [
                mat(),
                len(),
                matNueva(9, 5),
                lenNueva(9, 20)
            ],
            2,
            resultados => {

                assert.deepEqual(
                    resultados.map(r => r.fecha),
                    [
                        fecha(5, 20),
                        fecha(9, 20)
                    ]
                );

                assert.deepEqual(
                    resultados[0].evaluaciones_id,
                    ['EVA001', 'EVA002']
                );

                assert.deepEqual(
                    resultados[1].evaluaciones_id,
                    ['EVA006', 'EVA007']
                );
            }
        );

        await probar(
            'CASO L - Nuevas evidencias dentro de 30 días',
            [
                mat(),
                len(),
                matNueva(5, 25),
                lenNueva(5, 30)
            ],
            1
        );

        await probar(
            'CASO M - Tres episodios independientes',
            [
                mat(),
                len(),
                matNueva(7, 5),
                lenNueva(7, 20),
                matTercera(9, 5),
                lenTercera(9, 20)
            ],
            3,
            resultados => {

                assert.deepEqual(
                    resultados.map(r => r.fecha),
                    [
                        fecha(5, 20),
                        fecha(7, 20),
                        fecha(9, 20)
                    ]
                );

                const evidencias = resultados.map(
                    r => new Set(r.evaluaciones_id)
                );

                for (let i = 0; i < evidencias.length; i++) {
                    for (let j = i + 1; j < evidencias.length; j++) {

                        const compartidas = [
                            ...evidencias[i]
                        ].filter(id => evidencias[j].has(id));

                        assert.equal(
                            compartidas.length,
                            0,
                            'Los episodios comparten evidencias'
                        );
                    }
                }
            }
        );

        await probar(
            'CASO N - Sin reutilizar evidencia anterior',
            [
                mat(),
                len(),
                matNueva(9, 5),
                len(9, 20)
            ],
            1
        );

        await probar(
            'CASO O - Evaluación compartida entre estudiantes',
            [
                mat(),
                len()
            ],
            1,
            resultados => {

                assert.equal(
                    resultados[0].estudiante_id,
                    'EST001'
                );

                assert.deepEqual(
                    resultados[0].asignaturas_id,
                    ['LEN', 'MAT']
                );
            }
        );

        console.log('\n====================================');
        console.log(`PRUEBAS APROBADAS: ${aprobadas}/15`);
        console.log('TODAS LAS PRUEBAS AM-03 APROBADAS');
        console.log('====================================');

    } finally {

        alertaRepository.obtenerHistorialAcademico =
            obtenerOriginal;
    }
};

ejecutarPruebas()
    .catch(error => {
        console.error('ERROR AM-03:', error);
        process.exitCode = 1;
    });