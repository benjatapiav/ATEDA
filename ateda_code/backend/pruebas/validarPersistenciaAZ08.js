const { validarAnalisisObservaciones } = require(
    '../src/services/validacionObservacionesService'
);

// Dos observaciones del mismo estudiante,
// pero registradas en una sola fecha.
const observaciones = [
    {
        observacion_id: 'TEST001',
        estudiante_id: 'EST002',
        fecha: '2026-10-15'
    },
    {
        observacion_id: 'TEST002',
        estudiante_id: 'EST002',
        fecha: '2026-10-15'
    }
];

// Simular una respuesta incorrecta del LLM.
const analisis = {
    dificultad_educativa: true,
    persistente: true,
    evidencia_suficiente: true,
    descripcion: 'Dificultad educativa persistente.',
    observaciones_id: ['TEST001', 'TEST002']
};

const resultado = validarAnalisisObservaciones(
    analisis,
    observaciones
);

console.log('AZ-08 detectada:', resultado);
console.log(
    'PRUEBA:',
    resultado === false ? 'SUPERADA' : 'FALLIDA'
);