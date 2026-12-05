
const assert = require('node:assert/strict');
const { evaluarAM06 } = require('../src/services/alertaService');

const ANIO = new Date().getFullYear();
const FECHA = `${ANIO}-08-15`;

const academica = (estudiante = 'EST001', regla = 'AZ-01') => ({
    estudiante_id: estudiante,
    regla,
    nivel: 'Azul',
    calificacion_id: `CAL-${estudiante}-${regla}`,
    evaluacion_id: `EVA-${estudiante}-${regla}`,
    fecha: FECHA
});

const asistencia = (estudiante = 'EST001', porcentaje = 80) => ({
    estudiante_id: estudiante,
    regla: 'AZ-07',
    nivel: 'Azul',
    asistencia_id: `ASI-${estudiante}`,
    anio: ANIO,
    mes: 8,
    porcentaje_asistencia: porcentaje
});

const observacion = (estudiante = 'EST001') => ({
    estudiante_id: estudiante,
    regla: 'AZ-08',
    nivel: 'Azul',
    fecha: FECHA,
    observaciones_id: [
        `OBS-${estudiante}-1`,
        `OBS-${estudiante}-2`
    ],
    grupos_recurrentes: [{
        observaciones_id: [
            `OBS-${estudiante}-1`,
            `OBS-${estudiante}-2`
        ]
    }]
});

const ejecutarPruebas = async () => {

    let aprobadas = 0;

    const probar = async (nombre, detecciones, verificar) => {

        const resultado = await evaluarAM06(detecciones);

        verificar(resultado);

        aprobadas++;

        console.log(`APROBADA: ${nombre}`);
    };

    await probar(
        '01. Académica + asistencia baja',
        [academica(), asistencia()],
        resultado => {
            assert.equal(resultado.length, 1);
            assert.deepEqual(
                new Set(resultado[0].reglas_origen),
                new Set(['AZ-01', 'AZ-07'])
            );
            assert.deepEqual(
                resultado[0].asistencias_id,
                ['ASI-EST001']
            );
        }
    );

    await probar(
        '02. Académica + observaciones recurrentes',
        [academica(), observacion()],
        resultado => {
            assert.equal(resultado.length, 1);
            assert.deepEqual(
                new Set(resultado[0].reglas_origen),
                new Set(['AZ-01', 'AZ-08'])
            );
            assert.equal(resultado[0].observaciones_id.length, 2);
        }
    );

    await probar(
        '03. Académica + asistencia + observaciones',
        [academica(), asistencia(), observacion()],
        resultado => {
            assert.equal(resultado.length, 1);
            assert.equal(resultado[0].reglas_origen.length, 3);
        }
    );

    await probar(
        '04. Solamente académica',
        [academica()],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '05. Asistencia + observaciones sin académica',
        [asistencia(), observacion()],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '06. Estudiantes diferentes',
        [academica('EST001'), asistencia('EST002')],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '07. Asistencia exactamente 85%',
        [academica(), asistencia('EST001', 85)],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '08. Asistencia inferior al 85%',
        [academica(), asistencia('EST001', 84.99)],
        resultado => assert.equal(resultado.length, 1)
    );

    await probar(
        '09. Dos alertas académicas + asistencia',
        [
            academica('EST001', 'AZ-01'),
            academica('EST001', 'AZ-09'),
            asistencia()
        ],
        resultado => {
            assert.equal(resultado.length, 1);
            assert.equal(resultado[0].calificaciones_id.length, 2);
        }
    );

    await probar(
        '10. Dos estudiantes con combinaciones válidas',
        [
            academica('EST001'),
            asistencia('EST001'),
            academica('EST002'),
            observacion('EST002')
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
        '11. Observaciones sin grupo recurrente',
        [
            academica(),
            {
                ...observacion(),
                grupos_recurrentes: []
            }
        ],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '12. Asistencia de otro año',
        [
            academica(),
            {
                ...asistencia(),
                anio: ANIO - 1
            }
        ],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '13. Detección académica de otro año',
        [
            {
                ...academica(),
                fecha: `${ANIO - 1}-08-15`
            },
            asistencia()
        ],
        resultado => assert.equal(resultado.length, 0)
    );

    await probar(
        '14. Sin detecciones',
        [],
        resultado => assert.equal(resultado.length, 0)
    );

    await assert.rejects(
        () => evaluarAM06(null),
        TypeError
    );

    aprobadas++;
    console.log('APROBADA: 15. Entrada inválida');

    console.log('\n====================================');
    console.log(`AM-06: ${aprobadas}/15 PRUEBAS APROBADAS`);
    console.log('====================================');
};

ejecutarPruebas().catch(error => {
    console.error('\nPRUEBA AM-06 FALLIDA');
    console.error(error);
    process.exitCode = 1;
});
