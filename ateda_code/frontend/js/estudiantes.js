// ==================================================
// ATEDA - LISTADO DE ESTUDIANTES CON ALERTAS
// ==================================================

const API_ALERTAS = 'http://localhost:3000/api/alertas';

const mensajeEstudiantes = document.getElementById('mensajeEstudiantes');
const contadorResultados = document.getElementById('contadorResultados');
const cuerpoTablaEstudiantes = document.getElementById('cuerpoTablaEstudiantes');

// ==================================================
// ELEMENTOS DE LOS FILTROS
// ==================================================

const filtroIdentificador = document.getElementById('filtroIdentificador');
const filtroNombre = document.getElementById('filtroNombre');
const filtroCurso = document.getElementById('filtroCurso');
const filtroNivel = document.getElementById('filtroNivel');
const filtroEstado = document.getElementById('filtroEstado');
const filtroMotivo = document.getElementById('filtroMotivo');

const botonLimpiarFiltros = document.getElementById('botonLimpiarFiltros');

// ==================================================
// DATOS DEL LISTADO
// ==================================================

let estudiantesRegistrados = [];

// ==================================================
// OBTENER FILTRO DE ALERTA DESDE LA URL
// ==================================================

const parametrosURL = new URLSearchParams(window.location.search);

const filtroAlerta = parametrosURL.get('alerta')?.toUpperCase();

// ==================================================
// NORMALIZAR TEXTO PARA BÚSQUEDAS
// ==================================================

const normalizarTexto = (valor) => {

    return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

};

// ==================================================
// OBTENER ESTUDIANTES DESDE LA API
// ==================================================

const obtenerEstudiantes = async () => {

    try {

        const respuesta = await fetch(
            `${API_ALERTAS}/estudiantes/todos`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (respuesta.status === 401) {
            mensajeEstudiantes.textContent = 'Error 401: Sesión no autorizada';
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No fue posible obtener los estudiantes');
        }

        const resultado = await respuesta.json();

        estudiantesRegistrados = resultado.estudiantes ?? [];

        // Cargar las opciones de curso.
        cargarCursos();

        // Conservar el filtro recibido desde Inicio.
        if (filtroAlerta) {
            filtroNivel.value = filtroAlerta;
        }

        // Mostrar los estudiantes.
        aplicarFiltros();

    } catch (error) {

        console.error('Error al obtener estudiantes:', error);

        mensajeEstudiantes.textContent =
            'No fue posible cargar el listado de estudiantes';

        contadorResultados.textContent = '';

    }

};


// ==================================================
// CARGAR CURSOS EN ORDEN ACADÉMICO
// ==================================================

const cargarCursos = () => {

    const cursos = new Map();

    const nivelesMedios = {
        '1': 1,
        '2': 2,
        '3': 3,
        '4': 4,
        'I': 1,
        'II': 2,
        'III': 3,
        'IV': 4
    };

    const romanos = {
        1: 'I',
        2: 'II',
        3: 'III',
        4: 'IV'
    };

    estudiantesRegistrados.forEach(estudiante => {

        const cursoOriginal = String(estudiante.curso ?? '').trim();
        const seccion = String(estudiante.seccion ?? '').trim();

        let nombreCurso = cursoOriginal;
        let orden = 999;

        const basico = cursoOriginal.match(/^(\d+)\s*°?\s*b[aá]sico$/i);
        const medio = cursoOriginal.match(/^(IV|III|II|I|[1-4])\s*°?\s*medio$/i);

        if (basico) {

            const numero = Number(basico[1]);

            nombreCurso = `${numero}° básico`;
            orden = numero;

        } else if (medio) {

            const numero = nivelesMedios[medio[1].toUpperCase()];

            nombreCurso = `${romanos[numero]} medio`;
            orden = 8 + numero;

        }

        const nombreCompleto = [nombreCurso, seccion]
            .filter(Boolean)
            .join(' ');

        // La opción conserva el valor original para filtrar correctamente.
        const valorOriginal = [cursoOriginal, seccion]
            .filter(Boolean)
            .join(' ');

        if (cursoOriginal) {

            cursos.set(valorOriginal, {
                valor: valorOriginal,
                nombre: nombreCompleto,
                orden
            });

        }

    });

    const cursosOrdenados = [...cursos.values()].sort((a, b) => {

        if (a.orden !== b.orden) {
            return a.orden - b.orden;
        }

        return a.nombre.localeCompare(b.nombre, 'es', {
            numeric: true
        });

    });

    filtroCurso.replaceChildren();

    const opcionTodos = document.createElement('option');

    opcionTodos.value = '';
    opcionTodos.textContent = 'Todos los cursos';

    filtroCurso.appendChild(opcionTodos);

    cursosOrdenados.forEach(curso => {

        const opcion = document.createElement('option');

        opcion.value = curso.valor;
        opcion.textContent = curso.nombre;

        filtroCurso.appendChild(opcion);

    });

};

// ==================================================
// APLICAR FILTROS COMBINADOS
// ==================================================

const aplicarFiltros = () => {

    const identificadorBuscado = normalizarTexto(filtroIdentificador.value);
    const nombreBuscado = normalizarTexto(filtroNombre.value);
    const cursoBuscado = normalizarTexto(filtroCurso.value);
    const nivelBuscado = normalizarTexto(filtroNivel.value);
    const estadoBuscado = normalizarTexto(filtroEstado.value);
    const motivoBuscado = normalizarTexto(filtroMotivo.value);

    const estudiantesFiltrados = estudiantesRegistrados.filter(estudiante => {

        const identificador = normalizarTexto(estudiante.estudiante_id);

        const nombreCompleto = normalizarTexto(
            `${estudiante.nombres ?? ''} ${estudiante.apellido_paterno ?? ''} ${estudiante.apellido_materno ?? ''}`
        );

        const cursoCompleto = normalizarTexto(
            [estudiante.curso, estudiante.seccion]
                .filter(Boolean)
                .join(' ')
        );

        const nivel = normalizarTexto(estudiante.nivel ?? 'SIN ALERTA');

        const estado = normalizarTexto(
            estudiante.estado ?? 'SIN ALERTA ACTIVA'
        );

        const motivo = normalizarTexto(
            estudiante.motivo ?? 'Sin detecciones activas'
        );

        return (
            identificador.includes(identificadorBuscado) &&
            nombreCompleto.includes(nombreBuscado) &&
            (!cursoBuscado || cursoCompleto === cursoBuscado) &&
            (!nivelBuscado || nivel === nivelBuscado) &&
            (!estadoBuscado || estado === estadoBuscado) &&
            motivo.includes(motivoBuscado)
        );

    });

    mostrarEstudiantes(estudiantesFiltrados);

    mensajeEstudiantes.textContent =
        `Total de estudiantes registrados: ${estudiantesRegistrados.length}`;

    contadorResultados.textContent =
        `Mostrando ${estudiantesFiltrados.length} de ${estudiantesRegistrados.length} estudiantes`;

};

// ==================================================
// MOSTRAR ESTUDIANTES EN LA TABLA
// ==================================================

const mostrarEstudiantes = (estudiantes) => {

    cuerpoTablaEstudiantes.replaceChildren();

    if (estudiantes.length === 0) {

        const fila = document.createElement('tr');
        const celda = document.createElement('td');

        celda.colSpan = 6;
        celda.textContent = 'No se encontraron estudiantes con los filtros seleccionados.';

        fila.appendChild(celda);
        cuerpoTablaEstudiantes.appendChild(fila);

        return;
    }

    estudiantes.forEach(estudiante => {

        const fila = document.createElement('tr');

        const datos = [
            estudiante.estudiante_id,
            `${estudiante.nombres} ${estudiante.apellido_paterno} ${estudiante.apellido_materno}`,
            `${estudiante.curso ?? 'Sin curso'} ${estudiante.seccion ?? ''}`,
            estudiante.nivel ?? 'SIN ALERTA',
            estudiante.estado ?? 'SIN ALERTA ACTIVA',
            estudiante.motivo ?? 'Sin detecciones activas'
        ];

        datos.forEach((dato, indice) => {

            const celda = document.createElement('td');

            if (indice === 1) {

                const enlace = document.createElement('a');

                enlace.href =
                    `./ficha_estudiante.html?id=${encodeURIComponent(estudiante.estudiante_id)}`;

                enlace.textContent = dato;
                enlace.classList.add('enlace-estudiante');

                celda.appendChild(enlace);

            } else {

                celda.textContent = dato;

            }

            // Columna Nivel.
            if (indice === 3 && estudiante.nivel) {

                celda.classList.add('nivel-alerta');
                celda.classList.add(
                    `nivel-${estudiante.nivel.toLowerCase()}`
                );

            }

            // Columna Estado.
            if (indice === 4) {

                celda.classList.add('estado-alerta');

                if (estudiante.estado === 'PENDIENTE') {
                    celda.classList.add('estado-pendiente');
                }

                if (estudiante.estado === 'EN SEGUIMIENTO') {
                    celda.classList.add('estado-seguimiento');
                }

            }

            fila.appendChild(celda);

        });

        cuerpoTablaEstudiantes.appendChild(fila);

    });

};

// ==================================================
// LIMPIAR FILTROS
// ==================================================

const limpiarFiltros = () => {

    filtroIdentificador.value = '';
    filtroNombre.value = '';
    filtroCurso.value = '';
    filtroNivel.value = '';
    filtroEstado.value = '';
    filtroMotivo.value = '';

    // Quitar el filtro de alerta de la URL.
    const nuevaURL = new URL(window.location.href);

    nuevaURL.searchParams.delete('alerta');

    window.history.replaceState({}, '', nuevaURL);

    aplicarFiltros();

};

// ==================================================
// EVENTOS DE LOS FILTROS
// ==================================================

filtroIdentificador.addEventListener('input', aplicarFiltros);
filtroNombre.addEventListener('input', aplicarFiltros);
filtroCurso.addEventListener('change', aplicarFiltros);
filtroNivel.addEventListener('change', aplicarFiltros);
filtroEstado.addEventListener('change', aplicarFiltros);
filtroMotivo.addEventListener('input', aplicarFiltros);

botonLimpiarFiltros.addEventListener('click', limpiarFiltros);

// ==================================================
// INICIALIZACIÓN
// ==================================================

obtenerEstudiantes();

// ==================================================
// ACTUALIZAR LISTADO AL REGRESAR A LA PÁGINA
// ==================================================

window.addEventListener('pageshow', (evento) => {

    if (evento.persisted) {
        obtenerEstudiantes();
    }

});