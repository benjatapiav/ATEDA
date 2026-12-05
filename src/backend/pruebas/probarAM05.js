
const assert = require('node:assert/strict');

const alertaRepository =
    require('../src/repositories/alertaRepository');

const alertaService =
    require('../src/services/alertaService');

// ==================================================
// ATEDA - PRUEBAS AISLADAS AM-05
// ==================================================

const anio = new Date().getFullYear();

const fecha = (mes, dia) =>
    `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

const observacion = (id, estudiante, mes, dia) => ({
    observacion_id: id,
    estudiante_id: estudiante,
    fecha: fecha(mes, dia),
    dimension: 'Académica',
    caracter: 'Atención',
    texto: `Observación educativa ${id}`
});

const historial = [
    observacion('OBS001', 'EST001', 4, 5),
    observacion('OBS002', 'EST001', 4, 20),
    observacion('OBS003', 'EST001', 5, 5),
    observacion('OBS004', 'EST001', 5, 6),
    observacion('OBS005', 'EST001', 6, 10),
    observacion('OBS006', 'EST001', 6, 20),
    observacion('OBS007', 'EST001', 9, 5),
    observacion('OBS008', 'EST001', 9, 20),
    observacion('OBS009', 'EST001', 4, 5),
    observacion('OBS010', 'EST001', 4, 5),
    observacion('OBS011', 'EST001', 4, 6),
    observacion('OBS012', 'EST001', 4, 10),
    observacion('OBS013', 'EST001', 5, 10),
    observacion('OBS014', 'EST001', 4, 5),
    observacion('OBS015', 'EST001', 5, 6),
    observacion('OBS016', 'EST001', 4, 5),
    observacion('OBS017', 'EST001', 5, 5),
    observacion('OBS018', 'EST001', 5, 6),
    observacion('OBS019', 'EST001', 6, 20),
    observacion('OBS020', 'EST001', 4, 5),
    observacion('OBS021', 'EST001', 4, 20),
    observacion('OBS022', 'EST001', 4, 21),
    observacion('OBS023', 'EST001', 5, 25),
    observacion('OBS024', 'EST001', 6, 5),
    observacion('OBS025', 'EST001', 4, 5),
    observacion('OBS026', 'EST001', 4, 20),
    observacion('OBS027', 'EST001', 9, 5),
    observacion('OBS028', 'EST001', 9, 20),
    observacion('OBS029', 'EST001', 4, 5),
    observacion('OBS030', 'EST001', 4, 20),
    observacion('OBS031', 'EST001', 4, 21),
    observacion('OBS032', 'EST001', 5, 25),
    observacion('OBS033', 'EST001', 6, 5),
    observacion('OBS034', 'EST001', 4, 5),
    observacion('OBS035', 'EST001', 4, 20),
    observacion('OBS036', 'EST001', 4, 21),
    observacion('OBS037', 'EST001', 4, 22),
    observacion('OBS038', 'EST001', 4, 5),
    observacion('OBS039', 'EST001', 4, 20),
    observacion('OBS040', 'EST001', 9, 5),
    observacion('OBS041', 'EST001', 9, 20),
    observacion('OBS001', 'EST002', 4, 5),
    observacion('OBS042', 'EST002', 4, 20)
];

const deteccionAZ08 = (estudiante, grupos) => ({
    estudiante_id: estudiante,
    regla: 'AZ-08',
    nivel: 'Azul',
    grupos_recurrentes: grupos.map(ids => ({
        observaciones_id: ids
    }))
});

const ejecutarPruebas = async () => {

    const obtenerOriginal =
        alertaRepository.obtenerObservacionesDocentes;

    alertaRepository.obtenerObservacionesDocentes =
        async () => historial;

    let aprobadas = 0;

    const probar = async (
        nombre,
        detecciones,
        cantidadEsperada,
        validar = null
    ) => {

        const resultados =
            await alertaService.evaluarAM05(detecciones);

        assert.equal(
            resultados.length,
            cantidadEsperada,
            `Cantidad incorrecta en ${nombre}`
        );

        for (const resultado of resultados) {
            assert.equal(resultado.regla, 'AM-05');
            assert.equal(resultado.nivel, 'Amarillo');
            assert.equal(resultado.observaciones_id.length, 2);
            assert.equal(
                new Set(resultado.observaciones_id).size,
                2
            );
        }

        if (validar) {
            validar(resultados);
        }

        aprobadas++;
        console.log(`APROBADO: ${nombre}`);
    };

    try {

        await probar(
            'CASO A - Dos observaciones dentro de 30 días',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS002']
            ])],
            1
        );

        await probar(
            'CASO B - Observaciones del mismo día',
            [deteccionAZ08('EST001', [
                ['OBS009', 'OBS010']
            ])],
            0
        );

        await probar(
            'CASO C - Más de 30 días',
            [deteccionAZ08('EST001', [
                ['OBS014', 'OBS015']
            ])],
            0
        );

        await probar(
            'CASO D - Exactamente 30 días',
            [deteccionAZ08('EST001', [
                ['OBS016', 'OBS017']
            ])],
            1
        );

        await probar(
            'CASO E - Dos grupos independientes',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS002'],
                ['OBS011', 'OBS012']
            ])],
            2
        );

        await probar(
            'CASO F - Evidencia inexistente',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS999']
            ])],
            0
        );

        await probar(
            'CASO G - Dos estudiantes',
            [
                deteccionAZ08('EST001', [
                    ['OBS001', 'OBS002']
                ]),
                deteccionAZ08('EST002', [
                    ['OBS001', 'OBS042']
                ])
            ],
            2,
            resultados => {
                assert.deepEqual(
                    resultados.map(r => r.estudiante_id).sort(),
                    ['EST001', 'EST002']
                );
            }
        );

        await probar(
            'CASO H - Dos episodios separados por meses',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS002', 'OBS007', 'OBS008']
            ])],
            2,
            resultados => {
                assert.deepEqual(
                    resultados.map(r => r.fecha),
                    [fecha(4, 20), fecha(9, 20)]
                );
            }
        );

        await probar(
            'CASO I - No duplicar evidencias entre grupos',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS002'],
                ['OBS001', 'OBS002']
            ])],
            1
        );

        await probar(
            'CASO J - Tres observaciones próximas',
            [deteccionAZ08('EST001', [
                ['OBS034', 'OBS035', 'OBS036']
            ])],
            1
        );

        await probar(
            'CASO K - Cuatro observaciones próximas',
            [deteccionAZ08('EST001', [
                ['OBS034', 'OBS035', 'OBS036', 'OBS037']
            ])],
            1
        );

        await probar(
            'CASO L - Nuevas evidencias dentro de 30 días',
            [deteccionAZ08('EST001', [
                ['OBS020', 'OBS021', 'OBS022', 'OBS023', 'OBS024']
            ])],
            2
        );

        await probar(
            'CASO M - Tres episodios independientes',
            [deteccionAZ08('EST001', [
                [
                    'OBS001', 'OBS002',
                    'OBS005', 'OBS006',
                    'OBS007', 'OBS008'
                ]
            ])],
            3
        );

        await probar(
            'CASO N - Detección no AZ-08',
            [{
                ...deteccionAZ08('EST001', [
                    ['OBS001', 'OBS002']
                ]),
                regla: 'AZ-07'
            }],
            0
        );

        await probar(
            'CASO O - Grupos de estudiantes separados',
            [deteccionAZ08('EST001', [
                ['OBS001', 'OBS042']
            ])],
            0
        );

        console.log('\n====================================');
        console.log(`PRUEBAS APROBADAS: ${aprobadas}/15`);
        console.log('TODAS LAS PRUEBAS AM-05 APROBADAS');
        console.log('====================================');

    } finally {
        alertaRepository.obtenerObservacionesDocentes =
            obtenerOriginal;
    }
};

ejecutarPruebas().catch(error => {
    console.error('ERROR AM-05:', error);
    process.exitCode = 1;
});
