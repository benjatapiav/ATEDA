# 📘 ATEDA

### Sistema de alerta temprana para la identificación de estudiantes con posibles dificultades del aprendizaje

![Estado](https://img.shields.io/badge/Estado-En%20etapa%20de%20pruebas-green)
![JavaScript](https://img.shields.io/badge/JavaScript-Frontend-yellow)
![Node.js](https://img.shields.io/badge/Node.js-Backend-green)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Base%20de%20datos-blue)
![Ollama](https://img.shields.io/badge/Ollama-LLM-black)

---

## 📖 Descripción del proyecto

**ATEDA** es un sistema de alerta temprana desarrollado como proyecto de título de la carrera de Ingeniería en Informática de Duoc UC.

Su propósito es apoyar la identificación temprana de estudiantes que presentan posibles dificultades en su proceso de aprendizaje, mediante el análisis de antecedentes académicos, registros de asistencia y observaciones docentes.

El sistema centraliza información escolar, analiza indicadores, identifica patrones y genera alertas que permiten orientar la revisión y el seguimiento de los estudiantes por parte de los profesionales del establecimiento educacional.

ATEDA no realiza diagnósticos clínicos ni psicopedagógicos y no reemplaza el criterio profesional. Su función es proporcionar información organizada y oportuna para apoyar la toma de decisiones.

---

## 🎯 Objetivo general

Desarrollar un sistema de alerta temprana que permita identificar posibles dificultades del aprendizaje mediante el análisis de información cuantitativa y cualitativa proveniente del entorno escolar, facilitando la detección, revisión y seguimiento de los estudiantes.

### Objetivos específicos

- Centralizar antecedentes académicos y educativos.
- Identificar variaciones negativas y patrones persistentes.
- Implementar un motor de detección basado en indicadores y reglas.
- Clasificar las situaciones detectadas mediante niveles de alerta.
- Integrar un modelo de lenguaje para el análisis de información cualitativa.
- Facilitar el seguimiento de casos y el registro de intervenciones.
- Proporcionar información que apoye la toma de decisiones profesionales.

---

## 💡 Origen del proyecto

ATEDA surge a partir de una experiencia personal y del interés por comprender las dificultades que pueden enfrentar los estudiantes durante su trayectoria educativa.

El proyecto busca abordar el intervalo existente entre la aparición de las primeras señales de dificultad y su revisión por parte de un profesional, utilizando la tecnología como herramienta de apoyo para la detección temprana.

---

## 🎓 Alcance educativo

El sistema está orientado al contexto educacional chileno y contempla estudiantes desde **1° Básico hasta 4° Medio**.

Considera los siguientes tipos de establecimientos:

- Públicos.
- Particulares subvencionados.
- Particulares pagados.

La educación parvularia queda fuera del alcance del proyecto debido a sus diferencias metodológicas y curriculares.

Para la definición de indicadores y criterios educativos se consideran referencias oficiales y académicas, entre ellas las Bases Curriculares del Ministerio de Educación de Chile.

---

## ⚙️ Funcionamiento del sistema

ATEDA organiza su funcionamiento en seis etapas:

1. Recopilación de antecedentes escolares.
2. Procesamiento de información cuantitativa y cualitativa.
3. Evaluación de indicadores.
4. Aplicación de reglas de detección.
5. Generación y clasificación de alertas.
6. Revisión profesional y seguimiento.

El motor de detección evalúa los antecedentes disponibles mediante reglas previamente definidas, considerando factores como la variación, persistencia, acumulación y combinación de indicadores.

---

## 📊 Fuentes de información

| Fuente | Descripción |
|---|---|
| Calificaciones | Resultados de evaluaciones y evolución del rendimiento académico. |
| Asistencia | Registros de asistencia, porcentajes y persistencia de inasistencias. |
| Observaciones docentes | Información cualitativa registrada por los docentes. |
| Informes y documentos | Antecedentes complementarios considerados en el diseño del sistema. |
| Seguimientos | Registro de acciones, intervenciones y evolución de los casos. |

La gestión de informes y documentos se encuentra contemplada en el diseño, pero está pendiente de implementación funcional.

---

## 🚨 Sistema de alertas

ATEDA utiliza cuatro niveles de alerta para representar situaciones que requieren diferentes grados de atención.

| Nivel | Clasificación | Propósito |
|---|---|---|
| 🔵 Azul | Observación | Advertir señales que requieren observación. |
| 🟡 Amarillo | Atención | Identificar situaciones que requieren mayor atención. |
| 🟠 Naranja | Revisión | Advertir situaciones que requieren revisión profesional. |
| 🔴 Rojo | Intervención | Identificar situaciones que requieren atención prioritaria. |

La clasificación considera:

- Variaciones negativas del rendimiento académico.
- Persistencia de indicadores.
- Descensos en la asistencia.
- Observaciones docentes relevantes.
- Combinación de diferentes antecedentes.
- Existencia de acciones de seguimiento.

Los niveles de alerta son determinados por el motor de detección y no directamente por el modelo de lenguaje.

---

## 🧠 Inteligencia artificial

ATEDA integra un modelo de lenguaje de gran tamaño (LLM) ejecutado localmente mediante Ollama.

| Componente | Tecnología |
|---|---|
| Plataforma de ejecución | Ollama |
| Modelo de lenguaje | Qwen 2.5 |
| Tamaño del modelo | 3B |
| Modalidad de ejecución | Local |
| Comunicación | API REST |

El modelo de lenguaje cumple dos funciones principales:

### Análisis cualitativo

Procesa observaciones docentes para identificar antecedentes educativos relevantes, evaluar su persistencia y determinar si existe evidencia suficiente para complementar el análisis del estudiante.

### Generación de explicaciones

Genera una argumentación textual asociada a las alertas, facilitando la comprensión de los antecedentes que motivaron su detección.

La ejecución local del modelo permite evitar el envío de los antecedentes procesados por el LLM a servicios externos de inteligencia artificial.

El modelo no realiza diagnósticos, no determina autónomamente los niveles de alerta y no reemplaza la evaluación de un profesional.

---

## 👥 Roles y permisos

ATEDA incorpora un sistema de autenticación y autorización basado en roles.

| Rol | Propósito |
|---|---|
| Administrador | Administración del sistema, usuarios y seguimiento de casos. |
| Psicopedagogo | Revisión de antecedentes, alertas y seguimiento de estudiantes. |
|