
const API_ALERTAS = 'http://localhost:3000/api/alertas';
const API_AUTH = 'http://localhost:3000/api/auth';

// ==================================================
// IDENTIFICADOR DEL ESTUDIANTE
// ==================================================

const parametros = new URLSearchParams(window.location.search);
const estudianteId = parametros.get('id');

// ==================================================
// PERMISOS DEL USUARIO
// ==================================================

let puedeGestionarSeguimiento = false;
let puedeRegistrarObservacion = false;

// ==================================================
// DESCRIPCIÓN DE LAS REGLAS DE ALERTA
// ==================================================

const nombresReglasAlerta = {
    'AZ-01': 'Calificación crítica',
    'AZ-02': 'Caída significativa del rendimiento',
    'AZ-03': 'Bajo rendimiento reiterado en una asignatura',
    'AZ-04': 'Bajo rendimiento en varias asignaturas',
    'AZ-05': 'Bajo rendimiento combinado',
    'AZ-06': 'Bajo rendimiento en asignaturas no troncales',
    'AZ-07': 'Asistencia mensual insuficiente',
    'AZ-08': 'Dificultades persistentes en observaciones docentes',
    'AZ-09': 'Descenso progresivo del rendimiento'
};

// ==================================================
// CONVERTIR CÓDIGOS AZ EN DESCRIPCIONES
// ==================================================

const describirReglasAlerta = (motivo) => {

    if (!motivo) {
        return 'Sin motivo registrado';
    }

    return String(motivo).replace(/\bAZ-0[1-9]\b/g, (codigo) => {

        const descripcion = nombresReglasAlerta[codigo];

        return descripcion
            ? `${codigo} — ${descripcion}`
            : codigo;
    });
};

// ==================================================
// OBTENER PERMISOS DESDE LA SESIÓN ACTIVA
// ==================================================


const verificarPermisosSeguimiento = async () => {

    puedeGestionarSeguimiento = false;
    puedeRegistrarObservacion = false;

    try {

        const respuesta = await fetch(`${API_AUTH}/sesion`, {
            method: 'GET',
            credentials: 'include'
        });

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return false;
        }

        if (!respuesta.ok) {
            throw new Error('No fue posible verificar la sesión');
        }

        const resultado = await respuesta.json();

        const rol = resultado.usuario?.rol;

        // ==================================================
        // PERMISOS DE SEGUIMIENTO
        // ==================================================

        puedeGestionarSeguimiento = [
            'Administrador',
            'Psicopedagogo'
        ].includes(rol);

        // ==================================================
        // HU-009 - PERMISOS DE OBSERVACIONES DOCENTES
        // ==================================================

        puedeRegistrarObservacion = rol === 'Docente';

        const formulario = document.getElementById(
            'formularioObservacionDocente'
        );

        if (formulario) {
            formulario.hidden = !puedeRegistrarObservacion;
        }

        return true;

    } catch (error) {

        console.error('Error al verificar permisos:', error);

        puedeGestionarSeguimiento = false;
        puedeRegistrarObservacion = false;

        const formulario = document.getElementById(
            'formularioObservacionDocente'
        );

        if (formulario) {
            formulario.hidden = true;
        }

        return false;
    }
};


// ==================================================
// OBTENER FICHA DEL ESTUDIANTE
// ==================================================

const obtenerFichaEstudiante = async () => {

    const mensajeFicha = document.getElementById('mensajeFicha');

    if (!estudianteId) {
        mensajeFicha.textContent = 'No se indicó un estudiante.';
        return;
    }

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No fue posible obtener la ficha del estudiante');
        }

        const resultado = await respuesta.json();
        console.log('Datos de la ficha:', resultado.estudiante);

        mostrarFichaEstudiante(resultado.estudiante);

        mensajeFicha.textContent = 'Información cargada correctamente.';

    } catch (error) {

        console.error('Error al obtener ficha:', error);

        mensajeFicha.textContent =
            'No fue posible cargar la información del estudiante.';
    }
};


 

 // ==================================================
 // MOSTRAR FICHA DEL ESTUDIANTE
 // ==================================================

const mostrarFichaEstudiante = (estudiante) => {

    if (!estudiante) {
        console.error('No se recibieron datos del estudiante');
        return;
    }

    // ==================================================
    // INFORMACIÓN GENERAL
    // ==================================================

    const campoId = document.getElementById('estudianteId');
    const campoNombre = document.getElementById('nombreEstudiante');
    const campoFechaNacimiento = document.getElementById('fechaNacimiento');
    const campoCurso = document.getElementById('cursoEstudiante');
    const campoNivelAlerta = document.getElementById('nivelAlerta');
    const campoEstadoAlerta = document.getElementById('estadoAlerta');
    const campoMotivoAlerta = document.getElementById('motivoAlerta');

    if (campoId) {
        campoId.textContent = estudiante.estudiante_id ?? estudianteId;
    }

    if (campoNombre) {

        const nombreCompleto = [
            estudiante.nombres,
            estudiante.apellido_paterno,
            estudiante.apellido_materno
        ]
            .filter(Boolean)
            .join(' ')
            .trim();

        campoNombre.textContent =
            nombreCompleto ||
            estudiante.nombre ||
            'Sin nombre registrado';
    }

    if (campoFechaNacimiento) {

        const fechaOriginal = estudiante.fecha_nacimiento;

        if (fechaOriginal) {

            const fechaTexto = String(fechaOriginal).slice(0, 10);
            const partes = fechaTexto.split('-');

            campoFechaNacimiento.textContent =
                partes.length === 3
                    ? `${partes[2]}-${partes[1]}-${partes[0]}`
                    : fechaTexto;

        } else {

            campoFechaNacimiento.textContent = 'No registrada';
        }
    }

    if (campoCurso) {
        campoCurso.textContent = estudiante.curso ?? 'No registrado';
    }

    // ==================================================
    // NIVEL DE ALERTA Y COLOR
    // ==================================================

    if (campoNivelAlerta) {

        const nivel = String(
            estudiante.nivel ??
            estudiante.nivel_alerta ??
            'Sin alerta'
        ).trim().toUpperCase();

        campoNivelAlerta.textContent = nivel;

        campoNivelAlerta.classList.remove(
            'alerta-azul',
            'alerta-amarilla',
            'alerta-naranja',
            'alerta-roja'
        );

        const clasesNivel = {
            'AZUL': 'alerta-azul',
            'AMARILLO': 'alerta-amarilla',
            'NARANJA': 'alerta-naranja',
            'ROJO': 'alerta-roja'
        };

        if (clasesNivel[nivel]) {
            campoNivelAlerta.classList.add(clasesNivel[nivel]);
        }
    }

    if (campoEstadoAlerta) {
        campoEstadoAlerta.textContent =
            estudiante.estado ?? 'Sin estado';
    }

    if (campoMotivoAlerta) {
        campoMotivoAlerta.textContent =
            describirReglasAlerta(estudiante.motivo);
    }

    // ==================================================
    // HU-015 - CONFIGURAR EXPLICACIÓN DE ALERTA
    // ==================================================

    configurarExplicacionAlerta(estudiante);

    // ==================================================
    // IDENTIFICAR CONTROLES DE SEGUIMIENTO
    // ==================================================

    const botonIniciarSeguimiento =
        document.getElementById('botonIniciarSeguimiento');

    const seccionRegistrarIntervencion =
        document.getElementById('seccionRegistrarIntervencion');

    const botonCerrarCaso =
        document.getElementById('botonCerrarCaso');

    const seccionCerrarCaso =
        document.getElementById('seccionCerrarCaso');

    // ==================================================
    // VERIFICAR ESTADO Y PERMISOS
    // ==================================================

    const tieneAlerta = Boolean(estudiante.alerta_id);

    // ==================================================
    // PRESENTACIÓN CUANDO NO EXISTE ALERTA ACTIVA
    // ==================================================

    const mensajeSinAlerta =
        document.getElementById('mensajeSinAlerta');

    const contenidoAlertaActiva =
        document.getElementById('contenidoAlertaActiva');

    if (mensajeSinAlerta) {
        mensajeSinAlerta.hidden = tieneAlerta;
    }

    if (contenidoAlertaActiva) {
        contenidoAlertaActiva.hidden = !tieneAlerta;
    }

    const puedeIniciarSeguimiento =
        puedeGestionarSeguimiento &&
        tieneAlerta &&
        estudiante.estado === 'PENDIENTE';

    const puedeRegistrarIntervencion =
        puedeGestionarSeguimiento &&
        tieneAlerta &&
        estudiante.estado === 'EN SEGUIMIENTO';

    const puedeCerrarCaso =
        puedeGestionarSeguimiento &&
        tieneAlerta &&
        estudiante.estado === 'EN SEGUIMIENTO';

    // ==================================================
    // BOTÓN INICIAR SEGUIMIENTO
    // ==================================================

    if (botonIniciarSeguimiento) {

        botonIniciarSeguimiento.hidden = !puedeIniciarSeguimiento;

        botonIniciarSeguimiento.dataset.alertaId =
            estudiante.alerta_id ?? '';
    }

    // ==================================================
    // SECCIÓN REGISTRAR INTERVENCIÓN
    // ==================================================

    if (seccionRegistrarIntervencion) {

        seccionRegistrarIntervencion.hidden =
            !puedeRegistrarIntervencion;

        seccionRegistrarIntervencion.dataset.alertaId =
            estudiante.alerta_id ?? '';
    }

    // ==================================================
    // BOTÓN CERRAR CASO
    // ==================================================

    if (botonCerrarCaso) {

        botonCerrarCaso.hidden = !puedeCerrarCaso;

        botonCerrarCaso.dataset.alertaId =
            estudiante.alerta_id ?? '';
    }

    // ==================================================
    // FORMULARIO DE CIERRE
    // ==================================================

    if (seccionCerrarCaso && !puedeCerrarCaso) {
        seccionCerrarCaso.hidden = true;
    }
};



 
// ==================================================
// OBTENER HISTORIAL DE SEGUIMIENTO
// ==================================================

const obtenerHistorialSeguimiento = async () => {

    const contenedorHistorial =
        document.getElementById('historialSeguimiento');

    if (!estudianteId) {
        return;
    }

    try {

    const respuesta = await fetch(
        `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/seguimientos`,
        {
            method: 'GET',
            credentials: 'include'
        }
    );

    if (respuesta.status === 401) {
        window.location.replace('./login.html');
        return;
    }

    if (!respuesta.ok) {
        throw new Error('No fue posible obtener el historial de seguimiento');
    }
    const resultado = await respuesta.json();

    // ==================================================
    // VERIFICAR DATOS RECIBIDOS DESDE EL BACKEND
    // ==================================================

    console.log(
        'Historial de seguimiento recibido:',
        resultado.intervenciones
    );

    
historialIntervencionesEvolucion =
    Array.isArray(resultado.intervenciones)
        ? resultado.intervenciones
        : [];

mostrarHistorialSeguimiento(
    historialIntervencionesEvolucion
);


    } catch (error) {

        console.error('Error al obtener historial:', error);

        if (contenedorHistorial) {
            contenedorHistorial.textContent =
                'No fue posible cargar el historial de seguimiento.';
        }
    }
};

// ==================================================
// MOSTRAR HISTORIAL DE SEGUIMIENTO
// ==================================================


const mostrarHistorialSeguimiento = (intervenciones) => {

    const contenedorHistorial =
        document.getElementById('historialSeguimiento');

    if (!contenedorHistorial) {
        return;
    }

    contenedorHistorial.replaceChildren();

    if (!Array.isArray(intervenciones) || intervenciones.length === 0) {

        const mensaje = document.createElement('div');

        mensaje.textContent =
            'Este estudiante todavía no tiene intervenciones registradas.';

        contenedorHistorial.appendChild(mensaje);

        return;
    }

    // ==================================================
    // DESCRIPCIONES DE LAS CLASIFICACIONES
    // ==================================================

    const nombresClasificaciones = {
        CONTROLADA: 'Situación controlada',
        MEJORA_PARCIAL: 'Mejora parcial',
        SIN_CAMBIOS: 'Sin cambios',
        EMPEORAMIENTO: 'Empeoramiento',
        INFORMACION_INSUFICIENTE: 'Información insuficiente'
    };

    intervenciones.forEach((intervencion) => {

        // ==================================================
        // CONTENEDOR DE LA INTERVENCIÓN
        // ==================================================

        const tarjeta = document.createElement('div');

        tarjeta.classList.add('tarjeta-intervencion');

        // ==================================================
        // FECHA
        // ==================================================

        const fecha = document.createElement('div');

        fecha.classList.add('intervencion-fecha');

        const fechaRegistro =
            intervencion.fecha_registro ??
            intervencion.fecha ??
            null;

        fecha.textContent = fechaRegistro
            ? new Date(fechaRegistro).toLocaleDateString('es-CL', {
                timeZone: 'America/Santiago',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            })
            : 'Fecha no registrada';

        // ==================================================
        // RESPONSABLE
        // ==================================================

        const responsable = document.createElement('div');

        responsable.classList.add('intervencion-responsable');

        responsable.textContent =
            `Responsable: ${intervencion.profesional ?? 'No registrado'}`;

        // ==================================================
        // ACCIÓN REALIZADA
        // ==================================================

        const accion = document.createElement('div');

        accion.classList.add('intervencion-accion');

        accion.textContent =
            `Acción: ${intervencion.accion ?? 'No registrada'}`;

        // ==================================================
        // RESULTADO
        // ==================================================

        const resultado = document.createElement('div');

        resultado.classList.add('intervencion-resultado');

        resultado.textContent =
            `Resultado: ${intervencion.resultado || 'No registrado'}`;

        // ==================================================
        // CLASIFICACIÓN DEL RESULTADO
        // ==================================================

        const clasificacion = document.createElement('div');

        clasificacion.classList.add('intervencion-clasificacion');

        const codigoClasificacion =
            intervencion.clasificacion_resultado;

        const descripcionClasificacion =
            nombresClasificaciones[codigoClasificacion] ??
            'No registrada';

        clasificacion.textContent =
            `Clasificación: ${descripcionClasificacion}`;

        // ==================================================
        // INCORPORAR ELEMENTOS
        // ==================================================

        tarjeta.appendChild(fecha);
        tarjeta.appendChild(responsable);
        tarjeta.appendChild(accion);
        tarjeta.appendChild(resultado);
        tarjeta.appendChild(clasificacion);

        contenedorHistorial.appendChild(tarjeta);
    });
};


// ==================================================
// OBTENER HISTORIAL DE ALERTAS
// ==================================================


const obtenerHistorialAlertas = async () => {

    const contenedor = document.getElementById('historialAlertas');

    if (!contenedor) {
        return;
    }

    if (!estudianteId) {
        contenedor.textContent = 'No se indicó un estudiante.';
        return;
    }

    try {

        // ==================================================
        // CONSULTAR ALERTAS E HISTORIAL DE NIVELES
        // ==================================================

        const [respuestaAlertas, respuestaNiveles] = await Promise.all([
            fetch(
                `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/alertas`,
                {
                    method: 'GET',
                    credentials: 'include'
                }
            ),
            fetch(
                `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/historial-niveles`,
                {
                    method: 'GET',
                    credentials: 'include'
                }
            )
        ]);

        // ==================================================
        // VALIDAR AUTENTICACIÓN
        // ==================================================

        if (
            respuestaAlertas.status === 401 ||
            respuestaNiveles.status === 401
        ) {
            window.location.replace('./login.html');
            return;
        }

        // ==================================================
        // VALIDAR RESPUESTAS
        // ==================================================

        if (!respuestaAlertas.ok || !respuestaNiveles.ok) {
            throw new Error(
                'No fue posible obtener el historial de alertas y niveles'
            );
        }

        // ==================================================
        // PROCESAR INFORMACIÓN
        // ==================================================


        const datosAlertas = await respuestaAlertas.json();
        const datosNiveles = await respuestaNiveles.json();

        // ==================================================
        // ALMACENAR DATOS PARA EVOLUCIÓN CRONOLÓGICA
        // HU-018
        // ==================================================

        historialAlertasEvolucion =
            Array.isArray(datosAlertas.alertas)
                ? datosAlertas.alertas
                : [];

        historialNivelesEvolucion =
            Array.isArray(datosNiveles.historial)
                ? datosNiveles.historial
                : [];

        // ==================================================
        // MOSTRAR HISTORIAL DE ALERTAS EXISTENTE
        // ==================================================

        mostrarHistorialAlertas(
            historialAlertasEvolucion,
            historialNivelesEvolucion
        );


    } catch (error) {

        console.error(
            'Error al obtener historial de alertas:',
            error
        );

        contenedor.textContent =
            'No fue posible cargar el historial de alertas.';
    }
};


// ==================================================
// MOSTRAR HISTORIAL DE ALERTAS
// ==================================================


const mostrarHistorialAlertas = (alertas, historialNiveles = []) => {

    const contenedor = document.getElementById('historialAlertas');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    if (!Array.isArray(alertas) || alertas.length === 0) {
        contenedor.textContent =
            'Este estudiante todavía no tiene alertas registradas.';
        return;
    }

    // ==================================================
    // MOTIVOS DE CIERRE
    // ==================================================

    const motivosCierre = {
        ALTA_OBJETIVOS: 'Alta por cumplimiento de objetivos',
        INASISTENCIA_APOYOS: 'Salida por inasistencia a apoyos',
        TRASLADO: 'Traslado de establecimiento',
        OTRO: 'Otro motivo'
    };

    // ==================================================
    // FORMATEAR FECHA
    // ==================================================

    const formatearFecha = (valor) => {

        if (!valor) {
            return 'No registrada';
        }

        const fecha = new Date(valor);

        return Number.isNaN(fecha.getTime())
            ? 'Fecha no válida'
            : fecha.toLocaleDateString('es-CL', {
                timeZone: 'America/Santiago',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
    };

    // ==================================================
    // AGREGAR CAMPO A LA TARJETA
    // ==================================================

    const agregarCampo = (tarjeta, etiqueta, valor) => {

        const campo = document.createElement('div');

        const titulo = document.createElement('strong');
        titulo.textContent = `${etiqueta}: `;

        const contenido = document.createElement('span');
        contenido.textContent = valor ?? 'No registrado';

        campo.appendChild(titulo);
        campo.appendChild(contenido);

        tarjeta.appendChild(campo);
    };

    // ==================================================
    // GENERAR TARJETAS DEL HISTORIAL
    // ==================================================

    alertas.forEach((alerta) => {

        const tarjeta = document.createElement('div');

        tarjeta.classList.add('tarjeta-alerta-historica');

        // ==================================================
        // IDENTIFICAR NIVEL DE ALERTA
        // ==================================================

        const nivel = String(
            alerta.nivel ?? ''
        ).trim().toUpperCase();

        const clasesNivel = {
            AZUL: 'historial-azul',
            AMARILLO: 'historial-amarillo',
            NARANJA: 'historial-naranja',
            ROJO: 'historial-rojo'
        };

        if (clasesNivel[nivel]) {
            tarjeta.classList.add(clasesNivel[nivel]);
        }

        // ==================================================
        // INFORMACIÓN GENERAL
        // ==================================================

        agregarCampo(tarjeta, 'Alerta', alerta.alerta_id);
        agregarCampo(tarjeta, 'Nivel', alerta.nivel);
        agregarCampo(tarjeta, 'Estado', alerta.estado);

        agregarCampo(
            tarjeta,
            'Motivo de la alerta',
            describirReglasAlerta(alerta.motivo)
        );

        // ==================================================
        // FECHA DE INICIO DEL SEGUIMIENTO
        // ==================================================

        if (alerta.fecha_inicio_seguimiento) {

            agregarCampo(
                tarjeta,
                'Inicio del seguimiento',
                formatearFecha(alerta.fecha_inicio_seguimiento)
            );
        }

        // ==================================================
        // HISTORIAL DE CAMBIOS DE NIVEL - HU-018
        // ==================================================

        const cambios = Array.isArray(historialNiveles)
            ? historialNiveles.filter(
                (registro) =>
                    String(registro.alerta_id) ===
                    String(alerta.alerta_id)
            )
            : [];

        cambios.sort((a, b) => {
            const diferencia =
                new Date(a.fecha_cambio) - new Date(b.fecha_cambio);

            return diferencia ||
                Number(a.historial_id) - Number(b.historial_id);
        });

        if (cambios.length > 0) {

            const seccion = document.createElement('div');
            seccion.classList.add('historial-cambios-nivel');

            const titulo = document.createElement('strong');
            titulo.textContent = 'Historial de niveles:';

            seccion.appendChild(titulo);

            cambios.forEach((cambio) => {

                const registro = document.createElement('div');

                const descripcion = cambio.nivel_anterior
                    ? `${cambio.nivel_anterior} → ${cambio.nivel_nuevo}`
                    : `Nivel registrado: ${cambio.nivel_nuevo}`;

                registro.textContent =
                    `${formatearFecha(cambio.fecha_cambio)} — ${descripcion}`;

                seccion.appendChild(registro);
            });

            tarjeta.appendChild(seccion);
        }

        // ==================================================
        // INFORMACIÓN DEL CIERRE
        // ==================================================

        if (alerta.estado === 'CERRADO') {

            agregarCampo(
                tarjeta,
                'Motivo del cierre',
                motivosCierre[alerta.motivo_cierre] ??
                    alerta.motivo_cierre ??
                    'No registrado'
            );

            agregarCampo(
                tarjeta,
                'Observación del cierre',
                alerta.observacion_cierre
            );

            agregarCampo(
                tarjeta,
                'Fecha de cierre',
                formatearFecha(alerta.fecha_cierre)
            );
        }

        // ==================================================
        // INCORPORAR TARJETA
        // ==================================================

        contenedor.appendChild(tarjeta);
    });
};


 
// ==================================================
// INICIAR SEGUIMIENTO
// ==================================================

const iniciarSeguimiento = async () => {

    if (!puedeGestionarSeguimiento) {
        alert('No tienes permisos para iniciar seguimientos.');
        return;
    }

    const boton = document.getElementById('botonIniciarSeguimiento');

    const alertaId = boton?.dataset.alertaId;

    if (!alertaId) {
        alert('No se encontró la alerta del estudiante.');
        return;
    }

    // ==================================================
    // CONFIRMAR INICIO DE SEGUIMIENTO
    // ==================================================

    const confirmarInicio = window.confirm(
        '¿Desea iniciar el seguimiento de esta alerta?\n\n' +
        'El estado del caso cambiará de PENDIENTE a EN SEGUIMIENTO.'
    );

    if (!confirmarInicio) {
        return;
    }

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/${encodeURIComponent(alertaId)}/iniciar-seguimiento`,
            {
                method: 'PATCH',
                credentials: 'include'
            }
        );

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return;
        }

        if (respuesta.status === 403) {
            alert('No tienes permisos para iniciar seguimientos.');
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No fue posible iniciar el seguimiento');
        }

        alert('Seguimiento iniciado correctamente.');

        await obtenerFichaEstudiante();
        await obtenerHistorialSeguimiento();
        await obtenerHistorialAlertas();

        // ==================================================
        // ACTUALIZAR EVOLUCIÓN CRONOLÓGICA
        // HU-018
        // ==================================================

        mostrarEvolucionEstudiante();

    } catch (error) {

        console.error('Error al iniciar seguimiento:', error);

        alert('No fue posible iniciar el seguimiento.');
    }
};

// ==================================================
// REGISTRAR INTERVENCIÓN
// ==================================================


const registrarIntervencion = async (evento) => {

    evento.preventDefault();

    if (!puedeGestionarSeguimiento) {
        alert('No tienes permisos para registrar intervenciones.');
        return;
    }

    // ==================================================
    // OBTENER DATOS DEL FORMULARIO
    // ==================================================

    const seccion =
        document.getElementById('seccionRegistrarIntervencion');

    const alertaId = seccion?.dataset.alertaId;

    const campoAccion =
        document.getElementById('accionIntervencion');

    const campoResultado =
        document.getElementById('resultadoIntervencion');

    const campoClasificacion =
        document.getElementById('clasificacionResultado');

    const accion = campoAccion?.value.trim() ?? '';

    const resultado = campoResultado?.value.trim() ?? '';

    const clasificacionResultado =
        campoClasificacion?.value ?? '';

    // ==================================================
    // VALIDAR DATOS
    // ==================================================

    if (!alertaId) {
        alert('No se encontró la alerta asociada.');
        return;
    }

    if (!accion) {
        alert('Debes ingresar la acción realizada.');
        return;
    }

    if (!clasificacionResultado) {
        alert('Debes seleccionar una clasificación del resultado.');
        return;
    }

    // ==================================================
    // REGISTRAR INTERVENCIÓN
    // ==================================================

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/${encodeURIComponent(alertaId)}/intervenciones`,
            {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    accion,
                    resultado: resultado || null,
                    clasificacionResultado
                })
            }
        );

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return;
        }

        if (respuesta.status === 403) {
            alert('No tienes permisos para registrar intervenciones.');
            return;
        }

        if (!respuesta.ok) {
            const datosError = await respuesta.json().catch(() => ({}));

            throw new Error(
                datosError.mensaje ||
                'No fue posible registrar la intervención'
            );
        }

        // ==================================================
        // CONFIRMAR REGISTRO
        // ==================================================

        alert('Intervención registrada correctamente.');

        const formulario =
            document.getElementById('formularioIntervencion');

        if (formulario) {
            formulario.reset();
        }

        // ==================================================
        // ACTUALIZAR INFORMACIÓN
        // ==================================================

        await obtenerHistorialSeguimiento();
        await obtenerFichaEstudiante();

        // ==================================================
        // ACTUALIZAR EVOLUCIÓN CRONOLÓGICA
        // HU-018
        // ==================================================

        mostrarEvolucionEstudiante();

    } catch (error) {

        console.error(
            'Error al registrar intervención:',
            error
        );

        alert(error.message);
    }
};



// ==================================================
// MOSTRAR FORMULARIO DE CIERRE
// ==================================================

const mostrarFormularioCierre = () => {

    if (!puedeGestionarSeguimiento) {
        return;
    }

    const seccion = document.getElementById('seccionCerrarCaso');

    if (seccion) {
        seccion.hidden = false;
    }
};

// ==================================================
// CANCELAR CIERRE DEL CASO
// ==================================================

const cancelarCierreCaso = () => {

    const seccion = document.getElementById('seccionCerrarCaso');

    const formulario = document.getElementById('formularioCerrarCaso');

    if (formulario) {
        formulario.reset();
    }

    if (seccion) {
        seccion.hidden = true;
    }
};

// ==================================================
// CONFIRMAR CIERRE DEL CASO
// ==================================================

const confirmarCierreCaso = async (evento) => {

    evento.preventDefault();

    if (!puedeGestionarSeguimiento) {
        alert('No tienes permisos para cerrar casos.');
        return;
    }

    const botonCerrarCaso = document.getElementById('botonCerrarCaso');

    const alertaId = botonCerrarCaso?.dataset.alertaId;

    const campoMotivo = document.getElementById('motivoCierre');
    const campoObservacion = document.getElementById('observacionCierre');

    const motivoCierre = campoMotivo?.value.trim() ?? '';
    const observacionCierre = campoObservacion?.value.trim() ?? '';

    if (!alertaId) {
        alert('No se encontró la alerta asociada.');
        return;
    }

    if (!motivoCierre) {
        alert('Debes ingresar el motivo del cierre.');
        return;
    }

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/${encodeURIComponent(alertaId)}/cerrar-caso`,
            {
                method: 'PATCH',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    motivoCierre,
                    observacionCierre
                })
            }
        );

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return;
        }

        if (respuesta.status === 403) {
            alert('No tienes permisos para cerrar casos.');
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No fue posible cerrar el caso');
        }

        alert('Caso cerrado correctamente.');

        cancelarCierreCaso();

        await obtenerFichaEstudiante();
        await obtenerHistorialSeguimiento();
        await obtenerHistorialAlertas();

        // ==================================================
        // ACTUALIZAR EVOLUCIÓN CRONOLÓGICA
        // HU-018
        // ==================================================

        mostrarEvolucionEstudiante();

    } catch (error) {

        console.error('Error al cerrar caso:', error);

        alert('No fue posible cerrar el caso.');
    }
};


// ==================================================
// MOSTRAR TRAYECTORIA ESCOLAR DEL ESTUDIANTE
// ==================================================

const mostrarTrayectoriaEscolar = (matriculas) => {
    
    // ==================================================
    // OBTENER CONTENEDOR
    // ==================================================

    const contenedor =
        document.getElementById('trayectoriaEscolar');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    // ==================================================
    // VALIDAR MATRÍCULAS
    // ==================================================

    if (!Array.isArray(matriculas) || matriculas.length === 0) {

        contenedor.textContent =
            'Este estudiante no tiene matrículas registradas.';

        return;
    }

    // ==================================================
    // CREAR TABLA
    // ==================================================

    const tabla = document.createElement('table');

    const encabezado = document.createElement('thead');
    const filaEncabezado = document.createElement('tr');

    const columnas = [
        'Año',
        'Curso',
        'Sección',
        'Estado'
    ];

    columnas.forEach((columna) => {

        const celda = document.createElement('th');

        celda.textContent = columna;

        filaEncabezado.appendChild(celda);
    });

    encabezado.appendChild(filaEncabezado);

    // ==================================================
    // AGREGAR MATRÍCULAS
    // ==================================================

    const cuerpo = document.createElement('tbody');

    matriculas.forEach((matricula) => {

        const fila = document.createElement('tr');

        const valores = [
            matricula.anio,
            matricula.curso,
            matricula.seccion,
            matricula.estado_anio
        ];

        valores.forEach((valor) => {

            const celda = document.createElement('td');

            celda.textContent = valor ?? 'No registrado';

            fila.appendChild(celda);
        });

        cuerpo.appendChild(fila);
    });

    // ==================================================
    // INCORPORAR TABLA
    // ==================================================

    tabla.appendChild(encabezado);
    tabla.appendChild(cuerpo);

    contenedor.appendChild(tabla);
};

// ==================================================
// MOSTRAR RENDIMIENTO ACADÉMICO DEL ESTUDIANTE
// ==================================================

const mostrarRendimientoAcademico = (calificaciones) => {

    // ==================================================
    // OBTENER CONTENEDOR
    // ==================================================

    const contenedor =
        document.getElementById('rendimientoAcademico');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    // ==================================================
    // VALIDAR CALIFICACIONES
    // ==================================================

    if (
        !Array.isArray(calificaciones) ||
        calificaciones.length === 0
    ) {
        contenedor.textContent =
            'Este estudiante no tiene calificaciones registradas.';

        return;
    }

    // ==================================================
    // AGRUPAR CALIFICACIONES POR AÑO Y ASIGNATURA
    // ==================================================

    const anios = new Map();

    calificaciones.forEach((calificacion) => {

        const anio = calificacion.anio;
        const asignatura =
            calificacion.asignatura ?? 'Sin asignatura';

        if (!anios.has(anio)) {
            anios.set(anio, new Map());
        }

        const asignaturas = anios.get(anio);

        if (!asignaturas.has(asignatura)) {
            asignaturas.set(asignatura, []);
        }

        asignaturas.get(asignatura).push(calificacion);
    });

    // ==================================================
    // CREAR TABLAS POR AÑO
    // ==================================================

    const aniosOrdenados = [...anios.keys()].sort(
        (a, b) => Number(b) - Number(a)
    );

    aniosOrdenados.forEach((anio) => {

        const tituloAnio = document.createElement('h4');
        tituloAnio.textContent = `Año ${anio}`;

        contenedor.appendChild(tituloAnio);

        const tabla = document.createElement('table');

        const encabezado = document.createElement('thead');
        const filaEncabezado = document.createElement('tr');

        [
            'Asignatura',
            'Evaluaciones',
            'Promedio'
        ].forEach((nombre) => {

            const celda = document.createElement('th');
            celda.textContent = nombre;

            filaEncabezado.appendChild(celda);
        });

        encabezado.appendChild(filaEncabezado);

        const cuerpo = document.createElement('tbody');

        const asignaturas = anios.get(anio);

        // ==================================================
        // CALCULAR PROMEDIOS POR ASIGNATURA
        // ==================================================

        [...asignaturas.keys()].sort().forEach((nombre) => {

            const registros = asignaturas.get(nombre);

            const notas = registros
                .map(registro => Number(registro.nota))
                .filter(nota => Number.isFinite(nota));

            const promedio = notas.length > 0
                ? notas.reduce((suma, nota) => suma + nota, 0)
                    / notas.length
                : null;

            const fila = document.createElement('tr');

            const valores = [
                nombre,
                registros.length,
                promedio !== null
                    ? promedio.toFixed(2).replace('.', ',')
                    : 'Sin notas'
            ];

            valores.forEach((valor) => {

                const celda = document.createElement('td');
                celda.textContent = valor;

                fila.appendChild(celda);
            });

            cuerpo.appendChild(fila);
        });

        tabla.appendChild(encabezado);
        tabla.appendChild(cuerpo);

        contenedor.appendChild(tabla);
    });
};


// ==================================================
// MOSTRAR ASISTENCIA ESCOLAR DEL ESTUDIANTE
// ==================================================

const mostrarAsistenciaEscolar = (asistencias) => {

    const contenedor = document.getElementById('asistenciaEscolar');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    if (!Array.isArray(asistencias) || asistencias.length === 0) {
        contenedor.textContent =
            'Este estudiante no tiene registros de asistencia.';
        return;
    }

    // ==================================================
    // NOMBRES DE LOS MESES
    // ==================================================

    const meses = [
        'Enero', 'Febrero', 'Marzo', 'Abril',
        'Mayo', 'Junio', 'Julio', 'Agosto',
        'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    // ==================================================
    // AGRUPAR REGISTROS POR AÑO
    // ==================================================

    const registrosPorAnio = new Map();

    asistencias.forEach((registro) => {

        const anio = registro.anio;

        if (!registrosPorAnio.has(anio)) {
            registrosPorAnio.set(anio, []);
        }

        registrosPorAnio.get(anio).push(registro);
    });

    // ==================================================
    // GENERAR TABLAS POR AÑO
    // ==================================================

    const anios = [...registrosPorAnio.keys()]
        .sort((a, b) => Number(b) - Number(a));

    anios.forEach((anio) => {

        const titulo = document.createElement('h4');
        titulo.textContent = `Año ${anio}`;
        contenedor.appendChild(titulo);

        const tabla = document.createElement('table');

        const encabezado = document.createElement('thead');
        const filaEncabezado = document.createElement('tr');

        [
            'Mes',
            'Días de clase',
            'Presentes',
            'Ausentes',
            'Justificados',
            'Asistencia'
        ].forEach((nombre) => {

            const celda = document.createElement('th');
            celda.textContent = nombre;
            filaEncabezado.appendChild(celda);
        });

        encabezado.appendChild(filaEncabezado);

        const cuerpo = document.createElement('tbody');

        const registros = registrosPorAnio.get(anio)
            .sort((a, b) => Number(a.mes) - Number(b.mes));

        registros.forEach((registro) => {

            const fila = document.createElement('tr');

            const porcentaje = registro.porcentaje_asistencia;

            const valores = [
                meses[Number(registro.mes) - 1] ?? 'Mes desconocido',
                registro.dias_clase,
                registro.dias_presentes,
                registro.dias_ausentes,
                registro.ausencias_justificadas,
                porcentaje !== null && porcentaje !== undefined
                    ? `${Number(porcentaje).toFixed(2).replace('.', ',')} %`
                    : 'Sin información'
            ];

            valores.forEach((valor) => {

                const celda = document.createElement('td');
                celda.textContent = valor ?? 'No registrado';
                fila.appendChild(celda);
            });

            cuerpo.appendChild(fila);
        });

        tabla.appendChild(encabezado);
        tabla.appendChild(cuerpo);

        contenedor.appendChild(tabla);
    });
};


// ==================================================
// MOSTRAR OBSERVACIONES DOCENTES DEL ESTUDIANTE
// ==================================================

const mostrarObservacionesDocentes = (observaciones) => {

    // ==================================================
    // OBTENER CONTENEDOR
    // ==================================================

    const contenedor =
        document.getElementById('observacionesDocentes');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    // ==================================================
    // VALIDAR OBSERVACIONES
    // ==================================================

    if (
        !Array.isArray(observaciones) ||
        observaciones.length === 0
    ) {
        contenedor.textContent =
            'Este estudiante no tiene observaciones docentes registradas.';

        return;
    }

    // ==================================================
    // FORMATEAR FECHAS
    // ==================================================

    const formatearFecha = (valor) => {

        if (!valor) {
            return 'Fecha no registrada';
        }

        const fechaTexto = String(valor).slice(0, 10);
        const partes = fechaTexto.split('-');

        if (partes.length !== 3) {
            return fechaTexto;
        }

        return `${partes[2]}-${partes[1]}-${partes[0]}`;
    };

    // ==================================================
    // CREAR CAMPOS DE INFORMACIÓN
    // ==================================================

    const agregarCampo = (tarjeta, etiqueta, valor) => {

        const campo = document.createElement('div');

        const titulo = document.createElement('strong');
        titulo.textContent = `${etiqueta}: `;

        const contenido = document.createElement('span');
        contenido.textContent = valor ?? 'No registrado';

        campo.appendChild(titulo);
        campo.appendChild(contenido);

        tarjeta.appendChild(campo);
    };

    // ==================================================
    // ORDENAR OBSERVACIONES POR FECHA
    // ==================================================

    const registrosOrdenados = [...observaciones].sort(
        (a, b) => String(b.fecha).localeCompare(String(a.fecha))
    );

    // ==================================================
    // GENERAR TARJETAS DE OBSERVACIONES
    // ==================================================

    registrosOrdenados.forEach((observacion) => {

        const tarjeta = document.createElement('div');

        tarjeta.classList.add('tarjeta-observacion');

        agregarCampo(
            tarjeta,
            'Fecha',
            formatearFecha(observacion.fecha)
        );

        agregarCampo(
            tarjeta,
            'Dimensión',
            observacion.dimension
        );

        agregarCampo(
            tarjeta,
            'Carácter',
            observacion.caracter
        );

        agregarCampo(
            tarjeta,
            'Registrado por',
            observacion.autor_rol
        );

        agregarCampo(
            tarjeta,
            'Descripción',
            observacion.texto
        );

        contenedor.appendChild(tarjeta);
    });
};



// ==================================================
// HU-011 - MOSTRAR INDICADORES DEL ESTUDIANTE
// ==================================================


const mostrarIndicadoresEstudiante = (antecedentes) => {

    const contenedor = document.getElementById('indicadoresEstudiante');

    if (!contenedor) return;

    contenedor.replaceChildren();

    const calificaciones = antecedentes.calificaciones ?? [];
    const asistencias = antecedentes.asistencia ?? [];
    const observaciones = antecedentes.observaciones ?? [];

    const anios = [
        ...calificaciones.map(r => Number(r.anio)),
        ...asistencias.map(r => Number(r.anio))
    ].filter(Number.isFinite);

    if (anios.length === 0) {
        contenedor.textContent =
            'No existen datos suficientes para calcular indicadores.';
        return;
    }

    const anioActual = Math.max(...anios);
    const anioAnterior = anioActual - 1;

    // ==================================================
    // CALCULAR PROMEDIO ACADÉMICO POR AÑO
    // ==================================================

    const calcularPromedio = (anio) => {

        const notas = calificaciones
            .filter(r => Number(r.anio) === anio)
            .map(r => Number(r.nota))
            .filter(n => Number.isFinite(n) && n >= 1 && n <= 7);

        if (notas.length === 0) return null;

        return notas.reduce((suma, nota) => suma + nota, 0)
            / notas.length;
    };

    const promedioActual = calcularPromedio(anioActual);
    const promedioAnterior = calcularPromedio(anioAnterior);

    // ==================================================
    // VARIACIÓN Y TENDENCIA ACADÉMICA
    // ==================================================

    let variacion = null;
    let tendencia = 'Sin información suficiente';

    if (promedioActual !== null && promedioAnterior !== null) {

        variacion = promedioActual - promedioAnterior;

        if (variacion > 0.05) {
            tendencia = 'Mejora';
        } else if (variacion < -0.05) {
            tendencia = 'Disminución';
        } else {
            tendencia = 'Estable';
        }
    }

    // ==================================================
    // ASISTENCIA ACUMULADA
    // ==================================================

    const registrosAsistencia = asistencias.filter(
        r => Number(r.anio) === anioActual
    );

    const diasClase = registrosAsistencia.reduce(
        (suma, r) => suma + (Number(r.dias_clase) || 0), 0
    );

    const diasPresentes = registrosAsistencia.reduce(
        (suma, r) => suma + (Number(r.dias_presentes) || 0), 0
    );

    const asistenciaAcumulada = diasClase > 0
        ? (diasPresentes / diasClase) * 100
        : null;

    // ==================================================
    // OBSERVACIONES DOCENTES
    // ==================================================

    const observacionesAnio = observaciones.filter(
        r => String(r.fecha ?? '').slice(0, 4) === String(anioActual)
    );

    // ==================================================
    // FORMATO DE VALORES
    // ==================================================

    const formatearNumero = (valor) =>
        valor === null
            ? 'Sin información'
            : valor.toFixed(2).replace('.', ',');

    const variacionTexto = variacion === null
        ? 'Sin información'
        : `${variacion > 0 ? '+' : ''}${formatearNumero(variacion)} puntos`;

    // ==================================================
    // INDICADORES
    // ==================================================

    const indicadores = [
        ['Año de referencia', anioActual],
        ['Promedio académico anual', formatearNumero(promedioActual)],
        [`Promedio académico ${anioAnterior}`, formatearNumero(promedioAnterior)],
        ['Variación del rendimiento', variacionTexto],
        ['Tendencia académica', tendencia],
        [
            'Asistencia acumulada',
            asistenciaAcumulada === null
                ? 'Sin información'
                : `${formatearNumero(asistenciaAcumulada)} %`
        ],
        ['Observaciones docentes del año', observacionesAnio.length]
    ];

    // ==================================================
    // CONSTRUIR TABLA
    // ==================================================

    const tabla = document.createElement('table');
    const cuerpo = document.createElement('tbody');

    indicadores.forEach(([nombre, valor]) => {

        const fila = document.createElement('tr');
        const etiqueta = document.createElement('th');
        const dato = document.createElement('td');

        etiqueta.textContent = nombre;
        dato.textContent = valor;

        fila.append(etiqueta, dato);
        cuerpo.appendChild(fila);
    });

    tabla.appendChild(cuerpo);
    contenedor.appendChild(tabla);
};

// ==================================================
// OBTENER ANTECEDENTES ESCOLARES DEL ESTUDIANTE
// ==================================================

const obtenerAntecedentesEscolares = async () => {

    // ==================================================
    // OBTENER ELEMENTOS DE LA INTERFAZ
    // ==================================================

    const mensaje = document.getElementById('mensajeAntecedentes');

    // ==================================================
    // VALIDAR IDENTIFICADOR
    // ==================================================

    if (!estudianteId) {

        if (mensaje) {
            mensaje.textContent = 'No se identificó al estudiante';
        }

        return;
    }

    try {

        // ==================================================
        // CONSULTAR ANTECEDENTES ESCOLARES
        // ==================================================

        const respuesta = await fetch(
            `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/antecedentes`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                datos.mensaje || 'Error al consultar antecedentes escolares'
            );
        }

        // ==================================================
        // VALIDAR RESPUESTA
        // ==================================================

        if (!datos.antecedentes) {
            throw new Error('No se recibieron antecedentes escolares');
        }

        // ==================================================
        // MOSTRAR RESULTADOS
        // ==================================================

// ==================================================
// MOSTRAR RESULTADOS
// ==================================================

        console.log(
            'Antecedentes escolares:',
            datos.antecedentes
        );

        mostrarTrayectoriaEscolar(
            datos.antecedentes.matriculas
        );

        mostrarRendimientoAcademico(
            datos.antecedentes.calificaciones
        );

        mostrarAsistenciaEscolar(
            datos.antecedentes.asistencia
        );

        mostrarObservacionesDocentes(
            datos.antecedentes.observaciones
        );

        mostrarIndicadoresEstudiante(datos.antecedentes);

        if (mensaje) {
            mensaje.textContent =
                'Antecedentes escolares cargados correctamente';
        }

    } catch (error) {

        console.error(
            'Error al obtener antecedentes escolares:',
            error
        );

        if (mensaje) {
            mensaje.textContent = 'No fue posible cargar los antecedentes escolares';
        }
    }
};


 // ==================================================
 // HU-015 - CONFIGURAR BOTÓN DE EXPLICACIÓN
 // ==================================================

function configurarExplicacionAlerta(estudiante) {

    const bloque = document.getElementById(
        'bloqueExplicacionAlerta'
    );

    const boton = document.getElementById(
        'btnGenerarExplicacion'
    );

    const resultado = document.getElementById(
        'resultadoExplicacionAlerta'
    );

    if (!bloque || !boton || !resultado) {
        return;
    }

    resultado.textContent = '';

    if (!estudiante || !estudiante.alerta_id) {
        bloque.hidden = true;
        boton.onclick = null;
        return;
    }

    bloque.hidden = false;
    boton.disabled = false;

    boton.onclick = () => generarExplicacionAlerta(
        estudiante.estudiante_id,
        estudiante.alerta_id
    );
}


// ==================================================
// HU-015 - SOLICITAR EXPLICACIÓN A OLLAMA
// ==================================================

// ==================================================
// HU-015 - SOLICITAR EXPLICACIÓN A OLLAMA
// ==================================================

async function generarExplicacionAlerta(
    estudianteId,
    alertaId
) {

    const boton = document.getElementById(
        'btnGenerarExplicacion'
    );

    const resultado = document.getElementById(
        'resultadoExplicacionAlerta'
    );

    if (!boton || !resultado) {
        return;
    }

    boton.disabled = true;
    resultado.textContent = 'Generando explicación...';

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/explicacion`,
            {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    alertaId
                })
            }
        );

        if (respuesta.status === 401) {
            window.location.replace('./login.html');
            return;
        }

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                datos.mensaje ||
                'No fue posible generar la explicación'
            );
        }

        if (
            typeof datos.explicacion !== 'string' ||
            !datos.explicacion.trim()
        ) {
            throw new Error(
                'El servidor no entregó una explicación válida'
            );
        }

        resultado.textContent = datos.explicacion.trim();

    } catch (error) {

        console.error(
            'HU-015 - Error:',
            error.message
        );

        resultado.textContent =
            'No fue posible generar la explicación en este momento.';

    } finally {

        boton.disabled = false;

    }
}
document.getElementById(
    'contenedorExplicacionAlerta'
).hidden = false;

 // ==================================================
 // MOSTRAR EVOLUCIÓN CRONOLÓGICA DEL ESTUDIANTE
 // HU-018
 // ==================================================

const mostrarEvolucionEstudiante = () => {

    const contenedor =
        document.getElementById('evolucionEstudiante');

    if (!contenedor) {
        return;
    }

    contenedor.replaceChildren();

    const acontecimientos = [];

    // ==================================================
    // INICIOS DE SEGUIMIENTO Y CIERRES DE ALERTAS
    // ==================================================

    const motivosCierre = {
        ALTA_OBJETIVOS: 'Alta por cumplimiento de objetivos',
        INASISTENCIA_APOYOS: 'Salida por inasistencia a apoyos',
        TRASLADO: 'Traslado de establecimiento',
        OTRO: 'Otro motivo'
    };

    historialAlertasEvolucion.forEach((alerta) => {

        if (alerta.fecha_inicio_seguimiento) {

            acontecimientos.push({
                fecha: alerta.fecha_inicio_seguimiento,
                tipo: 'Inicio de seguimiento',
                descripcion: `Alerta ${alerta.alerta_id}`
            });
        }

        if (alerta.fecha_cierre) {

            const motivo =
                motivosCierre[alerta.motivo_cierre] ??
                alerta.motivo_cierre ??
                'No registrado';

            acontecimientos.push({
                fecha: alerta.fecha_cierre,
                tipo: 'Cierre de alerta',
                descripcion:
                    `Alerta ${alerta.alerta_id}. ` +
                    `Motivo: ${motivo}`
            });
        }
    });

    // ==================================================
    // CAMBIOS HISTÓRICOS DE NIVEL
    // ==================================================

    historialNivelesEvolucion.forEach((cambio) => {

        if (!cambio.fecha_cambio) {
            return;
        }

        const descripcion = cambio.nivel_anterior
            ? `${cambio.nivel_anterior} → ${cambio.nivel_nuevo}`
            : `Nivel registrado: ${cambio.nivel_nuevo}`;

        acontecimientos.push({
            fecha: cambio.fecha_cambio,
            tipo: 'Historial de nivel',
            descripcion:
                `Alerta ${cambio.alerta_id}. ${descripcion}`
        });
    });

    // ==================================================
    // INTERVENCIONES
    // ==================================================

    const nombresClasificaciones = {
        CONTROLADA: 'Situación controlada',
        MEJORA_PARCIAL: 'Mejora parcial',
        SIN_CAMBIOS: 'Sin cambios',
        EMPEORAMIENTO: 'Empeoramiento',
        INFORMACION_INSUFICIENTE: 'Información insuficiente'
    };

    historialIntervencionesEvolucion.forEach((intervencion) => {

        const fecha =
            intervencion.fecha_registro ??
            intervencion.fecha;

        if (!fecha) {
            return;
        }

        const clasificacion =
            nombresClasificaciones[
                intervencion.clasificacion_resultado
            ] ?? 'No registrada';

        acontecimientos.push({
            fecha,
            tipo: 'Intervención',
            descripcion:
                `Responsable: ${intervencion.profesional ?? 'No registrado'}. ` +
                `Acción: ${intervencion.accion ?? 'No registrada'}. ` +
                `Resultado: ${intervencion.resultado ?? 'No registrado'}. ` +
                `Clasificación: ${clasificacion}`
        });
    });

    // ==================================================
    // ORDENAR CRONOLÓGICAMENTE
    // ==================================================

    acontecimientos.sort((a, b) => {

        return new Date(a.fecha) - new Date(b.fecha);

    });

    // ==================================================
    // VALIDAR EXISTENCIA DE ACONTECIMIENTOS
    // ==================================================

    if (acontecimientos.length === 0) {

        contenedor.textContent =
            'No existen acontecimientos registrados para este estudiante.';

        return;
    }

    // ==================================================
    // MOSTRAR ACONTECIMIENTOS
    // ==================================================

    acontecimientos.forEach((acontecimiento) => {

        // ==================================================
        // CREAR TARJETA
        // ==================================================

        const tarjeta = document.createElement('div');

        tarjeta.classList.add('tarjeta-evolucion');

        // ==================================================
        // FECHA
        // ==================================================

        const fecha = document.createElement('div');

        fecha.classList.add('evolucion-fecha');

        const fechaRegistro = new Date(acontecimiento.fecha);

        fecha.textContent = Number.isNaN(fechaRegistro.getTime())
            ? 'Fecha no válida'
            : fechaRegistro.toLocaleDateString('es-CL', {
                timeZone: 'America/Santiago',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });

        // ==================================================
        // TIPO DE ACONTECIMIENTO
        // ==================================================

        const tipo = document.createElement('strong');

        tipo.textContent = acontecimiento.tipo;

        // ==================================================
        // DESCRIPCIÓN
        // ==================================================

        const descripcion = document.createElement('div');

        descripcion.textContent = acontecimiento.descripcion;

        // ==================================================
        // INCORPORAR ELEMENTOS
        // ==================================================

        tarjeta.appendChild(fecha);
        tarjeta.appendChild(tipo);
        tarjeta.appendChild(descripcion);

        contenedor.appendChild(tarjeta);
    });
};



let historialAlertasEvolucion = [];
let historialNivelesEvolucion = [];
let historialIntervencionesEvolucion = [];



const inicializarFichaEstudiante = async () => {

    // ==================================================
    // OCULTAR ACCIONES HASTA VERIFICAR PERMISOS
    // ==================================================

    const botonIniciarSeguimiento =
        document.getElementById('botonIniciarSeguimiento');

    const seccionRegistrarIntervencion =
        document.getElementById('seccionRegistrarIntervencion');

    const botonCerrarCaso =
        document.getElementById('botonCerrarCaso');

    const seccionCerrarCaso =
        document.getElementById('seccionCerrarCaso');

    if (botonIniciarSeguimiento) {
        botonIniciarSeguimiento.hidden = true;
    }

    if (seccionRegistrarIntervencion) {
        seccionRegistrarIntervencion.hidden = true;
    }

    if (botonCerrarCaso) {
        botonCerrarCaso.hidden = true;
    }

    if (seccionCerrarCaso) {
        seccionCerrarCaso.hidden = true;
    }

    // ==================================================
    // VERIFICAR SESIÓN Y PERMISOS
    // ==================================================

    const sesionValida = await verificarPermisosSeguimiento();

    if (!sesionValida) {
        return;
    }

    // ==================================================
    // CARGAR INFORMACIÓN DEL ESTUDIANTE
    // ==================================================

    await obtenerFichaEstudiante();

    await obtenerAntecedentesEscolares();

    await obtenerHistorialSeguimiento();

    await obtenerHistorialAlertas();

    // ==================================================
    // MOSTRAR EVOLUCIÓN CRONOLÓGICA
    // HU-018
    // ==================================================

    mostrarEvolucionEstudiante();
};




 // ==================================================
 // HU-009 - REGISTRAR OBSERVACIÓN DOCENTE
 // ==================================================

const registrarObservacionDocente = async (evento) => {

    evento.preventDefault();

    if (!puedeRegistrarObservacion) {
        return;
    }

    const formulario = document.getElementById(
        'formularioObservacionDocente'
    );

    const mensaje = document.getElementById(
        'mensajeObservacionDocente'
    );

    const boton = formulario.querySelector(
        'button[type="submit"]'
    );

    const dimension = document.getElementById(
        'dimensionObservacion'
    ).value;

    const caracter = document.getElementById(
        'caracterObservacion'
    ).value;

    const texto = document.getElementById(
        'textoObservacion'
    ).value.trim();

    mensaje.textContent = '';

    if (!dimension || !caracter || !texto) {
        mensaje.textContent = 'Complete todos los campos';
        return;
    }

    boton.disabled = true;

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/estudiantes/${encodeURIComponent(estudianteId)}/observaciones`,
            {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    dimension,
                    caracter,
                    texto
                })
            }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje ||
                'No fue posible registrar la observación'
            );
        }

        formulario.reset();

        await obtenerAntecedentesEscolares();

        mensaje.textContent =
            'Observación docente registrada correctamente';

    } catch (error) {

        console.error(
            'Error al registrar observación docente:',
            error
        );

        mensaje.textContent = error.message;

    } finally {

        boton.disabled = false;
    }
};


// ==================================================
// EVENTO: REGISTRAR OBSERVACIÓN DOCENTE
// ==================================================

const formularioObservacionDocente =
    document.getElementById('formularioObservacionDocente');

if (formularioObservacionDocente) {

    formularioObservacionDocente.addEventListener(
        'submit',
        registrarObservacionDocente
    );
}



// ==================================================
// EVENTO: INICIAR SEGUIMIENTO
// ==================================================

const botonIniciarSeguimiento =
    document.getElementById('botonIniciarSeguimiento');

if (botonIniciarSeguimiento) {

    botonIniciarSeguimiento.addEventListener(
        'click',
        iniciarSeguimiento
    );
}

// ==================================================
// EVENTO: REGISTRAR INTERVENCIÓN
// ==================================================

const formularioIntervencion =
    document.getElementById('formularioIntervencion');

if (formularioIntervencion) {

    formularioIntervencion.addEventListener(
        'submit',
        registrarIntervencion
    );
}

// ==================================================
// EVENTO: MOSTRAR FORMULARIO DE CIERRE
// ==================================================

const botonCerrarCaso =
    document.getElementById('botonCerrarCaso');

if (botonCerrarCaso) {

    botonCerrarCaso.addEventListener(
        'click',
        mostrarFormularioCierre
    );
}

// ==================================================
// EVENTO: CANCELAR CIERRE
// ==================================================

const botonCancelarCierre =
    document.getElementById('botonCancelarCierre');

if (botonCancelarCierre) {

    botonCancelarCierre.addEventListener(
        'click',
        cancelarCierreCaso
    );
}

// ==================================================
// EVENTO: CONFIRMAR CIERRE DEL CASO
// ==================================================

const formularioCerrarCaso =
    document.getElementById('formularioCerrarCaso');

if (formularioCerrarCaso) {

    formularioCerrarCaso.addEventListener(
        'submit',
        confirmarCierreCaso
    );
}

// ==================================================
// EJECUTAR INICIALIZACIÓN
// ==================================================

inicializarFichaEstudiante();
