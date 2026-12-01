const vacio = {
    pacientes: [],
    citas: [],
    tratamientos: [],
    casosClinicos: []
};

// Los datos viven en MySQL; esta variable es solo la copia en memoria
// de lo que devuelve la API (ya no se usa localStorage).
let datos = structuredClone(vacio);
let pacienteSeleccionado = null;
const API_BASE_URL = window.QUIRO_CONFIG?.apiBaseUrl || "";

/* ---------- Cliente HTTP genérico ---------- */

async function apiPeticion(url, opciones = {}) {
    let respuesta;

    try {
        respuesta = await fetch(API_BASE_URL + url, opciones);
    } catch {
        throw new Error("No hay conexión con el servidor.");
    }

    let resultado = null;

    try {
        resultado = await respuesta.json();
    } catch {
        // El servidor no devolvió JSON (error de PHP, página de error...).
    }

    if (!respuesta.ok || !resultado || !resultado.success) {
        throw new Error(
            (resultado && resultado.mensaje) ||
            `Error del servidor (${respuesta.status}).`
        );
    }

    return resultado;
}

const apiGet = url => apiPeticion(url);

const apiPost = (url, cuerpo = {}) => apiPeticion(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
});

/* ---------- Carga de datos desde MySQL ---------- */

async function cargarTodoBD() {
    try {
        const [pacientes, citas, tratamientos, casos] = await Promise.all([
            apiGet("api/pacientes/listar.php"),
            apiGet("api/citas/listar.php"),
            apiGet("api/tratamientos/listar.php"),
            apiGet("api/casos/listar.php")
        ]);

        datos.pacientes = pacientes.pacientes.map(p => ({
            ...p,
            id: Number(p.id),
            edad: p.edad !== null && p.edad !== "" ? `${p.edad} años` : ""
        }));

        datos.citas = citas.citas.map(c => ({
            ...c,
            id: Number(c.id),
            pacienteId: Number(c.pacienteId)
        }));

        datos.tratamientos = tratamientos.tratamientos.map(t => ({
            ...t,
            id: Number(t.id),
            pacienteId: Number(t.pacienteId)
        }));

        datos.casosClinicos = casos.casosClinicos.map(c => ({
            ...c,
            id: Number(c.id),
            pacienteId: Number(c.pacienteId)
        }));

        actualizarTodo();
    } catch (error) {
        console.error("Error al cargar datos:", error);
        alert("No se pudieron cargar los datos: " + error.message);
    }
}

function hoyISO() {
    const fecha = new Date();
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
}

function fechaBonita(fecha) {
    if (!fecha) return "—";
    const [y, m, d] = fecha.split("-");
    return y && m && d ? `${d}/${m}/${y}` : fecha;
}

function escapar(texto = "") {
    return String(texto).replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[caracter]));
}

function pacientePorId(id) {
    return datos.pacientes.find(p => p.id === Number(id));
}

function siguienteId() {
    return Math.max(
        0,
        ...datos.pacientes.map(x => x.id),
        ...datos.citas.map(x => x.id),
        ...datos.tratamientos.map(x => x.id),
        ...datos.casosClinicos.map(x => x.id)
    ) + 1;
}

function siguienteFolioCaso() {
    const numeros = datos.casosClinicos.map(c => {
        const coincidencia = String(c.folio || "").match(/CC-(\d+)/);
        return coincidencia ? Number(coincidencia[1]) : 0;
    });

    const siguiente = Math.max(0, ...numeros) + 1;
    return `CC-${String(siguiente).padStart(4, "0")}`;
}

function campo(label, name, type = "text", options = {}) {
    const required = options.required ? " required" : "";
    const min = options.min !== undefined ? ` min="${options.min}"` : "";
    const value = options.value ? ` value="${escapar(options.value)}"` : "";
    const placeholder = options.placeholder ? ` placeholder="${escapar(options.placeholder)}"` : "";

    return `<label>${label}<input name="${name}" type="${type}"${required}${min}${value}${placeholder}></label>`;
}

function campoDiagnostico() {
    return `<div class="diagnostico-field">
        <label>Diagnóstico
            <input name="diagnostico" type="text" placeholder="Escribe o selecciona zonas de dolor">
        </label>
        <button type="button" class="map-toggle" aria-expanded="false">⌖ Elegir zonas en el mapa</button>
        <div class="pain-map hidden">
            <div class="pain-map-heading">
                <strong>Selecciona las zonas con dolor</strong>
                <span>Puedes elegir más de una.</span>
            </div>
            <svg class="body-map" viewBox="0 0 520 350" role="group" aria-label="Mapa corporal interactivo de zonas de dolor">
                <g class="body-figure" aria-hidden="true">
                    <circle cx="130" cy="45" r="19"/>
                    <path d="M119 68h22v15l22 11-8 83-10 28h-30l-10-28-8-83 22-11z"/>
                    <path d="M99 96 78 105 61 155l-12 57M163 96l21 9 17 50 12 57M105 185l-8 70 4 69M155 185l8 70-4 69"/>
                    <circle cx="390" cy="45" r="19"/>
                    <path d="M379 68h22v15l22 11-8 83-10 28h-30l-10-28-8-83 22-11z"/>
                    <path d="M359 96 338 105l-17 50-12 57M423 96l21 9 17 50 12 57M365 185l-8 70 4 69M415 185l8 70-4 69"/>
                </g>

                <text class="figure-label" x="130" y="344" text-anchor="middle">FRENTE</text>
                <text class="figure-label" x="390" y="344" text-anchor="middle">ESPALDA</text>

                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor cervical" aria-label="Dolor cervical"><circle cx="130" cy="78" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de hombro" aria-label="Dolor de hombro"><circle cx="107" cy="101" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de hombro" aria-label="Dolor de hombro"><circle cx="153" cy="101" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de codo" aria-label="Dolor de codo"><circle cx="66" cy="158" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de codo" aria-label="Dolor de codo"><circle cx="194" cy="158" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de muñeca" aria-label="Dolor de muñeca"><circle cx="50" cy="211" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de muñeca" aria-label="Dolor de muñeca"><circle cx="210" cy="211" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor dorsal" aria-label="Dolor dorsal"><circle cx="390" cy="132" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor lumbar" aria-label="Dolor lumbar"><circle cx="390" cy="178" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de cadera" aria-label="Dolor de cadera"><circle cx="376" cy="200" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de cadera" aria-label="Dolor de cadera"><circle cx="404" cy="200" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de rodilla" aria-label="Dolor de rodilla"><circle cx="115" cy="255" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de rodilla" aria-label="Dolor de rodilla"><circle cx="165" cy="255" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de tobillo" aria-label="Dolor de tobillo"><circle cx="101" cy="322" r="9"/></g>
                <g class="pain-point" role="button" tabindex="0" data-pain="Dolor de tobillo" aria-label="Dolor de tobillo"><circle cx="159" cy="322" r="9"/></g>
            </svg>
            <p class="pain-map-help">Toca un punto del cuerpo para agregar o quitar esa zona del diagnóstico.</p>
        </div>
    </div>`;
}

function selector(label, name, choices, required = true) {
    return `<label>${label}
        <select name="${name}"${required ? " required" : ""}>
            ${choices.map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("")}
        </select>
    </label>`;
}

function bloqueFormulario(campos) {
    return `${campos}<button class="btn" type="submit">Guardar</button>`;
}

/* ESTADÍSTICAS */

function actualizarEstadisticas() {
    const ahora = new Date();
    const mes = String(ahora.getMonth() + 1).padStart(2, "0");
    const anio = String(ahora.getFullYear());

    const registrosMes = datos.pacientes.filter(p =>
        (p.fechaRegistro || "").startsWith(`${anio}-${mes}`)
    ).length;

    const citasHoy = datos.citas.filter(c =>
        c.fecha === hoyISO() && !["Cancelada", "Completada"].includes(c.estado)
    ).length;

    document.getElementById("totalPacientes").textContent = datos.pacientes.length;
    document.getElementById("pacientesEsteMes").textContent = `+${registrosMes} este mes`;

    document.getElementById("totalCitas").textContent =
        datos.citas.filter(c => !["Cancelada", "Completada"].includes(c.estado)).length;

    document.getElementById("citasRestantes").textContent = `${citasHoy} restantes hoy`;

    document.getElementById("totalTratamientos").textContent =
        datos.tratamientos.filter(t => t.estado === "Activo").length;
}

function filaVacia(tbody, columnas, mensaje) {
    tbody.innerHTML = `<tr><td class="empty" colspan="${columnas}">${mensaje}</td></tr>`;
}

/* PACIENTES */

function renderPacientes(filtro = "") {
    const tbody = document.getElementById("tablaPacientes");

    const lista = datos.pacientes.filter(p =>
        p.nombre.toLowerCase().includes(filtro.toLowerCase())
    );

    if (!lista.length) {
        return filaVacia(
            tbody,
            7,
            filtro ? "No se encontraron pacientes." : "Aún no hay pacientes registrados."
        );
    }

    tbody.innerHTML = lista.map(p => `
        <tr class="patient-row" data-id="${p.id}">
            <td>${escapar(p.folio)}</td>
            <td>${escapar(p.nombre)}</td>
            <td>${p.edad || "—"}</td>
            <td>${escapar(p.telefono || "—")}</td>
            <td>${escapar(p.diagnostico || "—")}</td>
            <td><span class="status ${p.estado === "Activo" ? "active" : "pending"}">${escapar(p.estado)}</span></td>
            <td class="row-actions">
                <button class="schedule-btn" data-cita-paciente="${p.id}">Agendar cita</button>
                <button class="edit-btn" data-edit-paciente="${p.id}">Editar</button>
                <button class="delete-btn" data-delete-paciente="${p.id}">Eliminar</button>
            </td>
        </tr>
    `).join("");

    tbody.querySelectorAll(".patient-row").forEach(row => {
        row.addEventListener("click", e => {
            if (!e.target.closest("button")) {
                mostrarFicha(Number(row.dataset.id));
            }
        });
    });

    tbody.querySelectorAll("[data-delete-paciente]").forEach(btn =>
        btn.addEventListener("click", () => eliminarPaciente(Number(btn.dataset.deletePaciente)))
    );

    tbody.querySelectorAll("[data-edit-paciente]").forEach(btn =>
        btn.addEventListener("click", () => editarPaciente(Number(btn.dataset.editPaciente)))
    );

    tbody.querySelectorAll("[data-cita-paciente]").forEach(btn =>
        btn.addEventListener("click", () => abrirFormularioCita(Number(btn.dataset.citaPaciente)))
    );
}

/* CITAS */

function renderCitas() {
    const tbody = document.getElementById("tablaCitas");

    if (!datos.citas.length) {
        return filaVacia(tbody, 6, "Aún no hay citas registradas.");
    }

    tbody.innerHTML = [...datos.citas]
        .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))
        .map(c => `
            <tr>
                <td>${fechaBonita(c.fecha)}</td>
                <td>${escapar(c.hora)}</td>
                <td>${escapar(pacientePorId(c.pacienteId)?.nombre || "—")}</td>
                <td>${escapar(c.tipo)}</td>
                <td>
                    <span class="status ${["Confirmada", "Completada"].includes(c.estado) ? "active" : "pending"}">
                        ${escapar(c.estado)}
                    </span>
                </td>
                <td class="row-actions">
                    ${["Cancelada", "Completada"].includes(c.estado)
                ? `<button class="edit-btn" data-restaurar-cita="${c.id}">Restaurar</button>`
                : `<button class="delete-btn" data-cancelar-cita="${c.id}">Cancelar</button>
                           <button class="edit-btn" data-completar-cita="${c.id}">Completar</button>`
            }
                    <button class="delete-btn" data-delete-cita="${c.id}">Eliminar</button>
                </td>
            </tr>
        `).join("");

    tbody.querySelectorAll("[data-delete-cita]").forEach(b =>
        b.addEventListener("click", async () => {
            const id = Number(b.dataset.deleteCita);

            if (!confirm("¿Deseas eliminar esta cita?")) return;

            try {
                const resultado = await apiPost("api/citas/eliminar.php", { id });

                datos.citas = datos.citas.filter(c => Number(c.id) !== id);
                actualizarTodo();

                alert("Cita eliminada correctamente.");

            } catch (error) {
                console.error(error);
                alert(error.message || "No se pudo eliminar la cita.");
            }
        })
    );

    tbody.querySelectorAll("[data-cancelar-cita]").forEach(b =>
        b.addEventListener("click", () => cambiarEstadoCita(Number(b.dataset.cancelarCita), "Cancelada"))
    );

    tbody.querySelectorAll("[data-completar-cita]").forEach(b =>
        b.addEventListener("click", () => cambiarEstadoCita(Number(b.dataset.completarCita), "Completada"))
    );

    tbody.querySelectorAll("[data-restaurar-cita]").forEach(b =>
        b.addEventListener("click", () => restaurarCita(Number(b.dataset.restaurarCita)))
    );
}

/* TRATAMIENTOS */

function renderTratamientos() {
    const tbody = document.getElementById("tablaTratamientos");

    if (!datos.tratamientos.length) {
        return filaVacia(tbody, 6, "Aún no hay tratamientos registrados.");
    }

    tbody.innerHTML = datos.tratamientos.map(t => `
        <tr>
            <td>${escapar(pacientePorId(t.pacienteId)?.nombre || "—")}</td>
            <td>${escapar(t.nombre)}</td>
            <td>${fechaBonita(t.fechaInicio)}</td>
            <td>${escapar(t.sesiones || "—")}</td>
            <td>
                <span class="status ${["Activo", "Completado"].includes(t.estado) ? "active" : "pending"}">
                    ${escapar(t.estado)}
                </span>
            </td>
            <td class="row-actions">
                ${t.estado === "Activo" ? `<button class="edit-btn" data-completar-tratamiento="${t.id}">Marcar completado</button>` : ""}
                <button class="delete-btn" data-delete-tratamiento="${t.id}">Eliminar</button>
            </td>
        </tr>
    `).join("");
    tbody.querySelectorAll("[data-delete-tratamiento]").forEach(b =>
        b.addEventListener("click", async () => {
            const id = Number(b.dataset.deleteTratamiento);
            if (!confirm("¿Eliminar este tratamiento?")) return;

            try {
                const resultado = await apiPost("api/tratamientos/eliminar.php", { id });

                datos.tratamientos = datos.tratamientos.filter(t => Number(t.id) !== id);
                actualizarTodo();
            } catch (error) {
                alert(error.message);
            }
        })
    );
    tbody.querySelectorAll("[data-completar-tratamiento]").forEach(b =>
        b.addEventListener("click", async () => {
            const id = Number(b.dataset.completarTratamiento);

            try {
                const resultado = await apiPost("api/tratamientos/actualizar.php", { id, estado: "Completado" });

                const tratamiento = datos.tratamientos.find(t => Number(t.id) === id);
                if (tratamiento) tratamiento.estado = "Completado";
                actualizarTodo();
            } catch (error) {
                alert(error.message);
            }
        })
    );
}

/* CASOS CLÍNICOS */

function renderCasos(filtro = "") {
    const tbody = document.getElementById("tablaCasos");

    const busqueda = filtro.toLowerCase().trim();

    const lista = datos.casosClinicos.filter(c => {
        const paciente = pacientePorId(c.pacienteId);
        const texto = [
            c.folio,
            c.nombreCaso,
            c.motivo,
            c.area,
            paciente?.nombre
        ].join(" ").toLowerCase();

        return texto.includes(busqueda);
    });

    if (!lista.length) {
        return filaVacia(
            tbody,
            7,
            busqueda ? "No se encontraron casos clínicos." : "Aún no hay casos clínicos registrados."
        );
    }

    tbody.innerHTML = [...lista]
        .sort((a, b) => (b.fechaCreacion || "").localeCompare(a.fechaCreacion || ""))
        .map(c => `
            <tr>
                <td class="case-folio">${escapar(c.folio)}</td>
                <td>${escapar(pacientePorId(c.pacienteId)?.nombre || "Paciente no disponible")}</td>
                <td>${escapar(c.nombreCaso)}</td>
                <td>${escapar(c.area || "—")}</td>
                <td>${fechaBonita(c.fechaCreacion)}</td>
                <td>
                    <span class="status ${c.estado === "Activo" ? "active" : "pending"}">
                        ${escapar(c.estado)}
                    </span>
                </td>
                <td class="row-actions case-actions">
                    <button class="view-btn" data-ver-caso="${c.id}">Ver</button>
                    <button class="edit-btn" data-editar-caso="${c.id}">Editar</button>
                    <button class="delete-btn" data-eliminar-caso="${c.id}">Eliminar</button>
                </td>
            </tr>
        `).join("");

    tbody.querySelectorAll("[data-ver-caso]").forEach(btn =>
        btn.addEventListener("click", () => verCaso(Number(btn.dataset.verCaso)))
    );

    tbody.querySelectorAll("[data-editar-caso]").forEach(btn =>
        btn.addEventListener("click", () => editarCaso(Number(btn.dataset.editarCaso)))
    );

    tbody.querySelectorAll("[data-eliminar-caso]").forEach(btn =>
        btn.addEventListener("click", () => eliminarCaso(Number(btn.dataset.eliminarCaso)))
    );
}

function camposCaso() {
    const pacientes = listaPacientes();

    return `
        <div class="form-grid">
            ${campo("Nombre del caso clínico", "nombreCaso", "text", {
        required: true,
        placeholder: "Ej. Dolor lumbar crónico"
    })}

            ${selector("Paciente asociado", "pacienteId", pacientes)}

            ${campo("Motivo de consulta", "motivo", "text", {
        required: true,
        placeholder: "Motivo principal de atención"
    })}

            ${campo("Área o especialidad", "area", "text", {
        required: true,
        placeholder: "Ej. Quiropráctica, columna vertebral..."
    })}

            ${campo("Fecha de nacimiento", "fechaNacimiento", "date")}

            ${campo("Fecha de creación", "fechaCreacion", "date", {
        required: true,
        value: hoyISO()
    })}

            <div class="wide">
                <label>Fotografía del paciente
                    <input type="file" name="fotografia" accept="image/*">
                </label>
                <div id="previewFotografia" class="case-photo-placeholder">Sin foto</div>
            </div>

            <label class="wide">Diagnóstico
                <textarea name="diagnostico" rows="3" placeholder="Diagnóstico clínico del paciente"></textarea>
            </label>

            <label class="wide">Antecedentes y datos adicionales
                <textarea name="antecedentes" rows="4" placeholder="Antecedentes médicos, observaciones y datos relevantes"></textarea>
            </label>

            <label class="wide">Plan de atención u observaciones
                <textarea name="datosAdicionales" rows="3" placeholder="Información complementaria del caso"></textarea>
            </label>

${selector("Estado del caso", "estado", [
        ["Abierto", "Abierto"],
        ["En seguimiento", "En seguimiento"],
        ["Cerrado", "Cerrado"]
    ])}
        </div>
    `;
}

function configurarPreviewFoto(fotoActual = "") {
    const inputFoto = form.querySelector('[name="fotografia"]');
    const preview = form.querySelector("#previewFotografia");

    if (!inputFoto || !preview) return;

    if (fotoActual) {
        preview.outerHTML = `<img id="previewFotografia" class="case-photo-preview" src="${fotoActual}" alt="Fotografía del paciente">`;
    }

    inputFoto.addEventListener("change", () => {
        const archivo = inputFoto.files[0];
        if (!archivo) return;

        if (!archivo.type.startsWith("image/")) {
            alert("Selecciona un archivo de imagen válido.");
            inputFoto.value = "";
            return;
        }

        const lector = new FileReader();

        lector.onload = () => {
            const imagen = form.querySelector("#previewFotografia");
            if (imagen) {
                imagen.outerHTML = `<img id="previewFotografia" class="case-photo-preview" src="${lector.result}" alt="Vista previa de la fotografía">`;
            }
        };

        lector.readAsDataURL(archivo);
    });
}

function leerFotografia(archivo) {
    return new Promise((resolve, reject) => {
        if (!archivo) {
            resolve("");
            return;
        }

        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(new Error("No se pudo leer la fotografía."));
        lector.readAsDataURL(archivo);
    });
}

function nuevoCaso() {
    if (!datos.pacientes.length) {
        return alert("Primero debes registrar un paciente.");
    }

    abrirModal(
        "Nuevo caso clínico",
        "Completa la información del expediente.",
        camposCaso(),
        async valores => {
            const pacienteId = Number(valores.pacienteId);
            const paciente = pacientePorId(pacienteId);

            if (!paciente) {
                throw new Error("Paciente no encontrado.");
            }

            const resultado = await apiPost("api/casos/guardar.php", {
                    pacienteId,
                    nombreCaso: valores.nombreCaso.trim(),
                    motivo: valores.motivo.trim(),
                    area: valores.area.trim(),
                    diagnostico: valores.diagnostico.trim(),
                    antecedentes: valores.antecedentes.trim(),
                    datosAdicionales: valores.datosAdicionales.trim(),
                    fechaCreacion: valores.fechaCreacion || hoyISO(),
                    estado: valores.estado
                });

            datos.casosClinicos.push({
                id: Number(resultado.id),
                folio: resultado.folio,
                pacienteId,
                nombreCaso: valores.nombreCaso.trim(),
                motivo: valores.motivo.trim(),
                area: valores.area.trim(),
                fechaNacimiento: valores.fechaNacimiento || "",
                fotografia: "",
                diagnostico: valores.diagnostico.trim(),
                antecedentes: valores.antecedentes.trim(),
                datosAdicionales: valores.datosAdicionales.trim(),
                fechaCreacion: valores.fechaCreacion || hoyISO(),
                estado: valores.estado
            });

            pacienteSeleccionado = pacienteId;
            actualizarTodo();

            alert("Caso clínico registrado correctamente.");
        }
    );

    configurarPreviewFoto();
}



function editarCaso(id) {
    const caso = datos.casosClinicos.find(c => Number(c.id) === Number(id));
    if (!caso) return;

    abrirModal(
        "Editar caso clínico",
        `Actualiza la información del expediente ${caso.folio}.`,
        camposCaso(),
        async valores => {
            const pacienteAnterior = pacientePorId(caso.pacienteId);
            const nuevoPacienteId = Number(valores.pacienteId);
            const nuevoPaciente = pacientePorId(nuevoPacienteId);

            if (!nuevoPaciente) {
                throw new Error("No se encontró el paciente seleccionado.");
            }

            const resultado = await apiPost("api/casos/actualizar.php", {
                    id: Number(caso.id),
                    pacienteId: nuevoPacienteId,
                    nombreCaso: valores.nombreCaso.trim(),
                    motivo: valores.motivo.trim(),
                    area: valores.area.trim(),
                    diagnostico: valores.diagnostico.trim(),
                    antecedentes: valores.antecedentes.trim(),
                    datosAdicionales: valores.datosAdicionales.trim(),
                    fechaCreacion: valores.fechaCreacion,
                    estado: valores.estado
                });

            const pacienteCambio = Number(caso.pacienteId) !== nuevoPacienteId;
            const nombreAnterior = caso.nombreCaso;

            Object.assign(caso, {
                pacienteId: nuevoPacienteId,
                nombreCaso: valores.nombreCaso.trim(),
                motivo: valores.motivo.trim(),
                area: valores.area.trim(),
                diagnostico: valores.diagnostico.trim(),
                antecedentes: valores.antecedentes.trim(),
                datosAdicionales: valores.datosAdicionales.trim(),
                fechaCreacion: valores.fechaCreacion,
                estado: valores.estado
            });

            if (pacienteCambio && pacienteAnterior) {
                pacienteAnterior.historial = (pacienteAnterior.historial || []).filter(
                    h => h.descripcion !==
                        `Caso clínico creado: ${nombreAnterior} (${caso.folio})`
                );
            }

            nuevoPaciente.historial = nuevoPaciente.historial || [];

            nuevoPaciente.historial.unshift({
                fecha: hoyISO(),
                descripcion: `Caso clínico actualizado: ${caso.nombreCaso} (${caso.folio})`
            });

            pacienteSeleccionado = nuevoPacienteId;
            actualizarTodo();

            alert("Caso clínico actualizado correctamente.");
        },
        {
            nombreCaso: caso.nombreCaso,
            pacienteId: String(caso.pacienteId),
            motivo: caso.motivo,
            area: caso.area || "",
            fechaNacimiento: caso.fechaNacimiento || "",
            fechaCreacion: caso.fechaCreacion,
            diagnostico: caso.diagnostico || "",
            antecedentes: caso.antecedentes || "",
            datosAdicionales: caso.datosAdicionales || "",
            estado: caso.estado
        }
    );

    configurarPreviewFoto(caso.fotografia || "");
}


function verCaso(id) {
    const caso = datos.casosClinicos.find(c => c.id === id);
    if (!caso) return;

    const paciente = pacientePorId(caso.pacienteId);

    document.getElementById("modalTitulo").textContent = "Expediente clínico";
    document.getElementById("modalDescripcion").textContent = `Folio ${caso.folio}`;

    form.innerHTML = `
        <div class="case-detail">
            <div class="case-detail-heading">
                ${caso.fotografia
            ? `<img src="${caso.fotografia}" alt="Fotografía del paciente">`
            : `<div class="case-photo-placeholder">Sin foto</div>`
        }
                <div>
                    <strong>${escapar(caso.nombreCaso)}</strong>
                    <span>${escapar(paciente?.nombre || "Paciente no disponible")}</span>
                    <span class="case-folio">${escapar(caso.folio)}</span>
                </div>
            </div>

            <div class="form-grid">
                <div class="case-detail-block">
                    <h3>Motivo de consulta</h3>
                    <p>${escapar(caso.motivo || "Sin información")}</p>
                </div>
                <div class="case-detail-block">
                    <h3>Área o especialidad</h3>
                    <p>${escapar(caso.area || "Sin información")}</p>
                </div>
                <div class="case-detail-block">
                    <h3>Fecha de nacimiento</h3>
                    <p>${fechaBonita(caso.fechaNacimiento)}</p>
                </div>
                <div class="case-detail-block">
                    <h3>Fecha de creación</h3>
                    <p>${fechaBonita(caso.fechaCreacion)}</p>
                </div>
            </div>

            <div class="case-detail-block">
                <h3>Diagnóstico</h3>
                <p>${escapar(caso.diagnostico || "Sin información")}</p>
            </div>

            <div class="case-detail-block">
                <h3>Antecedentes y datos adicionales</h3>
                <p>${escapar(caso.antecedentes || "Sin información")}</p>
            </div>

            <div class="case-detail-block">
                <h3>Plan de atención u observaciones</h3>
                <p>${escapar(caso.datosAdicionales || "Sin información")}</p>
            </div>

            <div class="case-detail-block">
                <h3>Estado del caso</h3>
                <p>${escapar(caso.estado)}</p>
            </div>

            <button type="button" class="btn" id="btnEditarDesdeVista">Editar caso</button>
        </div>
    `;

    form.onsubmit = null;

    form.querySelector("#btnEditarDesdeVista").addEventListener("click", () => {
        editarCaso(id);
    });

    modal.classList.remove("hidden");
}


async function eliminarCaso(id) {
    const caso = datos.casosClinicos.find(
        c => Number(c.id) === Number(id)
    );

    if (!caso) return;

    if (!confirm(`¿Eliminar el caso clínico ${caso.folio}? Esta acción no se puede deshacer.`)) {
        return;
    }

    try {
        const resultado = await apiPost("api/casos/eliminar.php", {
                id: Number(id)
            });

        datos.casosClinicos = datos.casosClinicos.filter(
            c => Number(c.id) !== Number(id)
        );

        const paciente = pacientePorId(caso.pacienteId);

        if (paciente) {
            paciente.historial = (paciente.historial || []).filter(
                h => !h.descripcion.includes(`(${caso.folio})`)
            );
        }

        actualizarTodo();

        alert("Caso clínico eliminado correctamente.");

    } catch (error) {
        console.error("Error al eliminar el caso clínico:", error);
        alert(error.message || "Ocurrió un error al eliminar el caso clínico.");
    }
}


/* FICHA DEL PACIENTE */

function mostrarFicha(id) {
    const p = pacientePorId(id);
    if (!p) return;

    pacienteSeleccionado = id;

    document.getElementById("btnCitaPaciente").disabled = false;
    document.getElementById("btnDescargarFicha").disabled = false;
    document.getElementById("nombrePaciente").textContent = p.nombre;
    document.getElementById("folioPaciente").textContent = `Folio ${p.folio}`;

    const avatar = document.getElementById("avatarPaciente");

    if (p.fotografia) {
        avatar.innerHTML = `<img src="${p.fotografia}" alt="Foto de ${escapar(p.nombre)}">`;
        avatar.style.background = "transparent";
        avatar.style.overflow = "hidden";
        avatar.querySelector("img").style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;";
    } else {
        avatar.textContent = p.nombre.trim().charAt(0).toUpperCase();
        avatar.style.background = "#555b4f";
    }

    document.getElementById("edadPaciente").textContent =
        p.edad || calcularEdad(p.fechaNacimiento) || "—";

    document.getElementById("telefonoPaciente").textContent = p.telefono || "—";
    document.getElementById("diagnosticoPaciente").textContent = p.diagnostico || "—";
    document.getElementById("inicioPaciente").textContent = fechaBonita(p.fechaInicio);
    document.getElementById("estadoPaciente").textContent = p.estado;
    document.getElementById("notasPaciente").textContent = p.notas || "—";

    const registros = [
        ...(p.historial || []),

        ...datos.citas
            .filter(c => c.pacienteId === id)
            .map(c => ({
                fecha: c.fecha,
                descripcion: `Cita: ${c.tipo} (${c.estado})`
            })),

        ...datos.tratamientos
            .filter(t => t.pacienteId === id)
            .map(t => ({
                fecha: t.fechaInicio,
                descripcion: `Tratamiento: ${t.nombre} (${t.estado})`
            })),

        ...datos.casosClinicos
            .filter(c => c.pacienteId === id)
            .map(c => ({
                fecha: c.fechaCreacion,
                descripcion: `Caso clínico: ${c.nombreCaso} (${c.folio})`
            }))
    ].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));

    const historial = document.getElementById("historialPaciente");

    historial.innerHTML = registros.length
        ? registros.map(r => `
            <div class="historial-item">
                <strong>${escapar(r.descripcion)}</strong>
                <span>${fechaBonita(r.fecha)}</span>
            </div>
        `).join("")
        : "<p>No hay historial registrado.</p>";
}

function generarPdfFicha(paciente) {
    const normalizar = valor => String(valor || "—")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[–—]/g, "-").replace(/[^\x20-\x7E]/g, "?");
    const eventos = [
        ...(paciente.historial || []).map(item => ({ fecha: item.fecha, texto: item.descripcion })),
        ...datos.citas.filter(c => Number(c.pacienteId) === Number(paciente.id)).map(c => ({
            fecha: c.fecha, texto: `Cita: ${c.tipo || "Sin tipo"} (${c.estado || "Sin estado"})`
        })),
        ...datos.tratamientos.filter(t => Number(t.pacienteId) === Number(paciente.id)).map(t => ({
            fecha: t.fechaInicio, texto: `Tratamiento: ${t.nombre || "Sin nombre"} (${t.estado || "Sin estado"})`
        })),
        ...datos.casosClinicos.filter(c => Number(c.pacienteId) === Number(paciente.id)).map(c => ({
            fecha: c.fechaCreacion, texto: `Caso clínico: ${c.nombreCaso || "Sin nombre"} (${c.folio || "Sin folio"})`
        }))
    ].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    const lineas = [
        "FICHA MEDICA DEL PACIENTE", `Generada: ${fechaBonita(hoyISO())}`, "",
        `Nombre: ${paciente.nombre}`, `Folio: ${paciente.folio || "—"}`,
        `Fecha de nacimiento: ${fechaBonita(paciente.fechaNacimiento)}`,
        `Edad: ${paciente.edad || calcularEdad(paciente.fechaNacimiento) || "—"}`,
        `Teléfono: ${paciente.telefono || "—"}`, `Diagnóstico: ${paciente.diagnostico || "—"}`,
        `Fecha de inicio: ${fechaBonita(paciente.fechaInicio)}`, `Estado: ${paciente.estado || "—"}`, "",
        "NOTAS CLINICAS", paciente.notas || "Sin notas registradas.", "", "HISTORIAL",
        ...(eventos.length ? eventos.map(e => `${fechaBonita(e.fecha)} - ${e.texto || "Registro"}`) : ["Sin historial registrado."])
    ].flatMap(linea => {
        const palabras = normalizar(linea).split(/\s+/);
        const resultado = [];
        let actual = "";
        palabras.forEach(palabra => {
            if ((actual + " " + palabra).trim().length > 88) {
                resultado.push(actual);
                actual = palabra;
            } else actual = (actual + " " + palabra).trim();
        });
        resultado.push(actual);
        return resultado;
    });

    const paginas = [];
    for (let i = 0; i < lineas.length; i += 40) paginas.push(lineas.slice(i, i + 40));
    const objetos = ["<< /Type /Catalog /Pages 2 0 R >>"];
    objetos.push(`<< /Type /Pages /Kids [${paginas.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${paginas.length} >>`);
    paginas.forEach((pagina, i) => {
        const idFuente = 3 + paginas.length * 2;
        const escapar = texto => normalizar(texto).replace(/[\\()]/g, "\\$&");
        const comandos = [
            "0.20 0.25 0.20 rg", "0 772 612 70 re f",
            "1 1 1 rg", "BT", "/F2 10 Tf", "50 817 Td", "(QUIROPRACTICLY) Tj", "ET",
            "BT", "/F2 20 Tf", "50 790 Td", "(Ficha medica del paciente) Tj", "ET",
            "0.91 0.94 0.88 rg", "BT", "/F1 9 Tf", "420 817 Td", `(${escapar(`Folio ${paciente.folio || "—"}`)}) Tj`, "ET",
            "0.35 0.39 0.34 rg", "BT", "/F1 9 Tf", "50 754 Td", `(${escapar(`Generada el ${fechaBonita(hoyISO())}`)}) Tj`, "ET"
        ];
        let y = 728;
        pagina.forEach(linea => {
            if (["FICHA MEDICA DEL PACIENTE", `Generada: ${fechaBonita(hoyISO())}`].includes(linea)) return;
            if (!linea) { y -= 7; return; }
            if (["NOTAS CLINICAS", "HISTORIAL"].includes(linea)) {
                comandos.push("0.91 0.94 0.88 rg", `50 ${y - 3} 512 19 re f`, "0.20 0.25 0.20 rg", "BT", "/F2 10 Tf", `60 ${y + 2} Td`, `(${escapar(linea)}) Tj`, "ET");
                y -= 25;
                return;
            }
            const campo = /^[^:]{2,28}:/.test(linea);
            comandos.push(campo ? "0.20 0.25 0.20 rg" : "0.25 0.28 0.25 rg", "BT", campo ? "/F2 10 Tf" : "/F1 10 Tf", `60 ${y} Td`, `(${escapar(linea)}) Tj`, "ET");
            y -= 15;
        });
        comandos.push("0.82 0.85 0.79 RG", "50 38 m", "562 38 l", "S", "0.40 0.44 0.39 rg", "BT", "/F1 8 Tf", "50 24 Td", "(Documento confidencial - uso clinico) Tj", "ET", "BT", "/F1 8 Tf", "520 24 Td", `(${i + 1} / ${paginas.length}) Tj`, "ET");
        const contenido = comandos.join("\n");
        objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 ${idFuente} 0 R /F2 ${idFuente + 1} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`);
        objetos.push(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
    });
    objetos.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objetos.forEach((objeto, i) => {
        offsets.push(pdf.length);
        pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    });
    const inicioXref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF`;

    const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `ficha-medica-${normalizar(paciente.folio || paciente.nombre).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById("btnDescargarFicha").addEventListener("click", () => {
    const paciente = pacienteSeleccionado && pacientePorId(pacienteSeleccionado);
    if (paciente) generarPdfFicha(paciente);
});

function calcularEdad(fechaNacimiento) {
    if (!fechaNacimiento) return "";

    const nacimiento = new Date(`${fechaNacimiento}T00:00:00`);
    if (Number.isNaN(nacimiento.getTime())) return "";

    const hoy = new Date();
    let edad = hoy.getFullYear() - nacimiento.getFullYear();

    const diferenciaMes = hoy.getMonth() - nacimiento.getMonth();

    if (
        diferenciaMes < 0 ||
        (diferenciaMes === 0 && hoy.getDate() < nacimiento.getDate())
    ) {
        edad--;
    }

    return edad >= 0 ? `${edad} años` : "";
}

function actualizarTodo() {
    actualizarEstadisticas();

    renderPacientes(document.getElementById("buscarPaciente").value);
    renderCitas();
    renderTratamientos();
    renderCasos(document.getElementById("buscarCaso").value);

    if (pacienteSeleccionado && pacientePorId(pacienteSeleccionado)) {
        mostrarFicha(pacienteSeleccionado);
    }
}

/* MODAL */

const modal = document.getElementById("modal");
const form = document.getElementById("formModal");

function abrirModal(titulo, descripcion, campos, guardar, iniciales = {}) {
    document.getElementById("modalTitulo").textContent = titulo;
    document.getElementById("modalDescripcion").textContent = descripcion;

    form.innerHTML = bloqueFormulario(campos);

    Object.entries(iniciales).forEach(([nombre, valor]) => {
        const control = form.elements.namedItem(nombre);
        if (control) control.value = valor ?? "";
    });

    activarMapaDiagnostico();

    form.onsubmit = async event => {
        event.preventDefault();

        const valores = Object.fromEntries(new FormData(form));

        try {
            await guardar(valores);
            cerrarModal();
        } catch (error) {
            console.error(error);
            alert(error.message || "Ocurrió un error al guardar la información.");
        }
    };

    modal.classList.remove("hidden");
    form.querySelector("input,select")?.focus();
}

function activarMapaDiagnostico() {
    const input = form.elements.namedItem("diagnostico");
    const toggle = form.querySelector(".map-toggle");
    const panel = form.querySelector(".pain-map");

    if (!input || !toggle || !panel) return;

    const puntos = [...panel.querySelectorAll(".pain-point")];

    const actualizarPuntos = () => {
        const valores = input.value.split(/[,;]/).map(x => x.trim()).filter(Boolean);

        puntos.forEach(p => {
            const activo = valores.includes(p.dataset.pain);
            p.classList.toggle("selected", activo);
            p.setAttribute("aria-pressed", String(activo));
        });
    };

    const alternarPunto = p => {
        const valores = input.value.split(/[,;]/).map(x => x.trim()).filter(Boolean);
        const texto = p.dataset.pain;

        const nuevos = valores.includes(texto)
            ? valores.filter(x => x !== texto)
            : [...valores, texto];

        input.value = nuevos.join(", ");
        actualizarPuntos();
        input.dispatchEvent(new Event("input", { bubbles: true }));
    };

    toggle.addEventListener("click", () => {
        const abierto = panel.classList.toggle("hidden");

        toggle.setAttribute("aria-expanded", String(!abierto));
        toggle.textContent = abierto ? "⌖ Elegir zonas en el mapa" : "Cerrar mapa de dolor";

        if (!abierto) actualizarPuntos();
    });

    puntos.forEach(p => {
        p.addEventListener("click", () => alternarPunto(p));

        p.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                alternarPunto(p);
            }
        });
    });

    input.addEventListener("input", actualizarPuntos);
    actualizarPuntos();
}

function cerrarModal() {
    modal.classList.add("hidden");
    form.reset();
    form.onsubmit = null;
}

document.getElementById("cerrarModal").addEventListener("click", cerrarModal);

modal.addEventListener("click", e => {
    if (e.target === modal) cerrarModal();
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") cerrarModal();
});



function listaPacientes() {
    return datos.pacientes.length
        ? datos.pacientes
            .map(p => [String(p.id), p.nombre])
            .sort((a, b) => a[1].localeCompare(b[1], "es"))
        : [];
}

function editarPaciente(id) {
    const p = pacientePorId(id);
    if (!p) return;

    const campos = `
        <div class="form-grid">
            ${campo("Nombre completo", "nombre", "text", { required: true })}
            ${campo("Fecha de nacimiento", "fechaNacimiento", "date")}
            ${campo("Teléfono", "telefono", "tel")}
            ${campoDiagnostico()}
            ${campo("Fecha de inicio", "fechaInicio", "date")}
            ${selector("Estado del paciente", "estado", [
        ["Activo", "Activo"],
        ["Inactivo", "Inactivo"]
    ])}
            <label class="wide">Notas clínicas
                <textarea name="notas" rows="3" placeholder="Antecedentes, observaciones u otra información"></textarea>
            </label>
        </div>
    `;

    abrirModal(
        "Editar paciente",
        "Actualiza los datos de su ficha.",
        campos,
        async v => {
            const resultado = await apiPost("api/pacientes/actualizar.php", {
                    id: id,
                    nombre: v.nombre.trim(),
                    fechaNacimiento: v.fechaNacimiento,
                    telefono: v.telefono.trim(),
                    diagnostico: v.diagnostico.trim(),
                    fechaInicio: v.fechaInicio,
                    notas: v.notas.trim(),
                    estado: v.estado
                });

            Object.assign(p, {
                nombre: v.nombre.trim(),
                fechaNacimiento: v.fechaNacimiento,
                telefono: v.telefono.trim(),
                edad: v.fechaNacimiento
                    ? Math.floor((new Date() - new Date(v.fechaNacimiento)) / 31557600000) + " años"
                    : "",
                diagnostico: v.diagnostico.trim(),
                fechaInicio: v.fechaInicio,
                estado: v.estado,
                notas: v.notas.trim()
            });

            pacienteSeleccionado = id;
            actualizarTodo();

            alert("Paciente actualizado correctamente.");
        },
        {
            nombre: p.nombre,
            fechaNacimiento: p.fechaNacimiento,
            telefono: p.telefono,
            diagnostico: p.diagnostico,
            fechaInicio: p.fechaInicio,
            estado: p.estado,
            notas: p.notas
        }
    );
}

async function eliminarPaciente(id) {
    const p = pacientePorId(id);

    if (!p || !confirm(`¿Eliminar la ficha de ${p.nombre}?`)) {
        return;
    }

    try {
        const resultado = await apiPost("api/pacientes/eliminar.php", { id: id });

        datos.pacientes = datos.pacientes.filter(x => Number(x.id) !== Number(id));
        datos.citas = datos.citas.filter(x => Number(x.pacienteId) !== Number(id));
        datos.tratamientos = datos.tratamientos.filter(x => Number(x.pacienteId) !== Number(id));
        datos.casosClinicos = datos.casosClinicos.filter(x => Number(x.pacienteId) !== Number(id));

        if (Number(pacienteSeleccionado) === Number(id)) {
            pacienteSeleccionado = null;
        }

        actualizarTodo();

        if (!pacienteSeleccionado) {
            document.getElementById("nombrePaciente").textContent = "Selecciona un paciente";
            document.getElementById("folioPaciente").textContent = "Folio —";

            const avatar = document.getElementById("avatarPaciente");
            avatar.textContent = "?";
            avatar.style.background = "#555b4f";

            document.getElementById("btnCitaPaciente").disabled = true;
            document.getElementById("btnDescargarFicha").disabled = true;

            [
                "edadPaciente",
                "telefonoPaciente",
                "diagnosticoPaciente",
                "inicioPaciente",
                "estadoPaciente",
                "notasPaciente"
            ].forEach(id => {
                document.getElementById(id).textContent = "—";
            });

            document.getElementById("historialPaciente").innerHTML =
                "<p>Selecciona un paciente para consultar su historial.</p>";
        }

        alert("Paciente eliminado correctamente.");

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}



document.getElementById("btnNuevoPaciente").addEventListener("click", () => {
    const campos = `
        <div class="form-grid">
            ${campo("Nombre completo", "nombre", "text", { required: true })}
            ${campo("Fecha de nacimiento", "fechaNacimiento", "date")}
            ${campo("Teléfono", "telefono", "tel")}
            ${campoDiagnostico()}
            ${campo("Fecha de inicio", "fechaInicio", "date")}
            ${selector("Estado del paciente", "estado", [
        ["Activo", "Activo"],
        ["Inactivo", "Inactivo"]
    ])}
            <label class="wide">Notas clínicas
                <textarea name="notas" rows="3" placeholder="Antecedentes, observaciones u otra información"></textarea>
            </label>
        </div>

        <fieldset>
            <legend>Cita inicial (opcional)</legend>
            <div class="form-grid">
                ${campo("Fecha", "citaFecha", "date")}
                ${campo("Hora", "citaHora", "time")}
                ${campo("Tipo de cita", "citaTipo", "text", { placeholder: "Evaluación inicial" })}
            </div>
        </fieldset>

        <fieldset>
            <legend>Tratamiento (opcional)</legend>
            <div class="form-grid">
                ${campo("Nombre del tratamiento", "tratamiento")}
                ${campo("Sesiones", "sesiones", "text", { placeholder: "0 / 10" })}
            </div>
        </fieldset>
    `;

    abrirModal(
        "Nuevo paciente",
        "Completa la ficha; puedes incluir su cita inicial y tratamiento.",
        campos,
        async v => {
            const resultado = await apiPost("api/pacientes/guardar.php", {
                nombre: v.nombre.trim(),
                fechaNacimiento: v.fechaNacimiento,
                telefono: v.telefono.trim(),
                diagnostico: v.diagnostico.trim(),
                fechaInicio: v.fechaInicio,
                estado: v.estado,
                notas: v.notas.trim(),
                citaFecha: v.citaFecha,
                citaHora: v.citaHora,
                citaTipo: v.citaTipo.trim(),
                tratamiento: v.tratamiento.trim(),
                sesiones: v.sesiones.trim()
            });

            const id = Number(resultado.id);

            // El servidor creó paciente, cita y tratamiento: se recarga todo
            // desde MySQL para que la pantalla refleje exactamente lo guardado.
            await cargarTodoBD();
            pacienteSeleccionado = id;
            mostrarFicha(id);
        }
    );
});



async function cambiarEstadoCita(id, estado) {
    const cita = datos.citas.find(c => Number(c.id) === Number(id));
    if (!cita) return;

    try {
        const resultado = await apiPost("api/citas/actualizar.php", { id, estado });

        cita.estadoAnterior = cita.estado;
        cita.estado = estado;

        actualizarTodo();

    } catch (error) {
        console.error(error);
        alert(error.message || "No se pudo actualizar la cita.");
    }
}

async function restaurarCita(id) {
    const cita = datos.citas.find(c => Number(c.id) === Number(id));

    if (!cita || !["Cancelada", "Completada"].includes(cita.estado)) return;

    const estado = cita.estadoAnterior || "Pendiente";

    try {
        const resultado = await apiPost("api/citas/actualizar.php", { id, estado });

        cita.estado = estado;
        delete cita.estadoAnterior;

        actualizarTodo();

    } catch (error) {
        console.error(error);
        alert(error.message || "No se pudo restaurar la cita.");
    }
}

function abrirFormularioCita(pacienteId = null) {
    const pacientes = listaPacientes();

    if (!pacientes.length) {
        return alert("Registra primero un paciente para poder asignar una cita.");
    }

    const iniciales = {
        fecha: hoyISO(),
        estado: "Pendiente"
    };

    if (pacienteId) {
        iniciales.pacienteId = String(pacienteId);
    }

    abrirModal(
        "Nueva cita",
        "Programa una cita para un paciente.",
        `
            <div class="form-grid">
                ${selector("Paciente", "pacienteId", pacientes)}
                ${campo("Fecha", "fecha", "date", { required: true, value: hoyISO() })}
                ${campo("Hora", "hora", "time", { required: true })}
                ${campo("Tipo de cita", "tipo", "text", {
            required: true,
            placeholder: "Consulta, seguimiento..."
        })}
                ${selector("Estado", "estado", [
            ["Pendiente", "Pendiente"],
            ["Confirmada", "Confirmada"],
            ["Completada", "Completada"],
            ["Cancelada", "Cancelada"]
        ])}
            </div>
        `,
        async v => {
            const resultado = await apiPost("api/citas/guardar.php", v);

            datos.citas.push({
                id: Number(resultado.id),
                pacienteId: Number(v.pacienteId),
                fecha: v.fecha,
                hora: v.hora,
                tipo: v.tipo.trim(),
                estado: v.estado
            });

            actualizarTodo();
        },
        iniciales
    );
}

document.getElementById("btnNuevaCita").addEventListener("click", () => abrirFormularioCita());

document.getElementById("btnCitaPaciente").addEventListener("click", () => {
    if (pacienteSeleccionado) {
        abrirFormularioCita(pacienteSeleccionado);
    }
});

/* TRATAMIENTOS */

document.getElementById("btnNuevoTratamiento").addEventListener("click", () => {
    const pacientes = listaPacientes();

    if (!pacientes.length) {
        return alert("Registra primero un paciente para poder asignar un tratamiento.");
    }

    abrirModal(
        "Nuevo tratamiento",
        "Agrega un tratamiento al expediente del paciente.",
        `
            <div class="form-grid">
                ${selector("Paciente", "pacienteId", pacientes)}
                ${campo("Tratamiento", "nombre", "text", { required: true })}
                ${campo("Fecha de inicio", "fechaInicio", "date", {
            required: true,
            value: hoyISO()
        })}
                ${campo("Sesiones realizadas / totales", "sesiones", "text", {
            placeholder: "0 / 10"
        })}
                ${selector("Estado", "estado", [
            ["Activo", "Activo"],
            ["Completado", "Completado"],
            ["Suspendido", "Suspendido"]
        ])}
            </div>
        `,
        async v => {
            const partes = v.sesiones.trim().split("/");
            const sesionesCompletadas = partes[0].trim() === ""
                ? 0
                : Number(partes[0].trim());

            const sesionesTotales = partes.length > 1
                ? Number(partes[1].trim())
                : null;

            if (
                !Number.isInteger(sesionesCompletadas) ||
                sesionesCompletadas < 0 ||
                (partes.length > 2) ||
                (sesionesTotales !== null &&
                    (!Number.isInteger(sesionesTotales) ||
                        sesionesTotales < 1 ||
                        sesionesCompletadas > sesionesTotales))
            ) {
                throw new Error("Escribe las sesiones en el formato 0 / 10.");
            }

            const resultado = await apiPost("api/tratamientos/guardar.php", {
                    pacienteId: Number(v.pacienteId),
                    nombre: v.nombre.trim(),
                    fechaInicio: v.fechaInicio,
                    sesionesCompletadas,
                    sesionesTotales,
                    estado: v.estado
                });

            datos.tratamientos.push({
                id: Number(resultado.id),
                pacienteId: Number(v.pacienteId),
                nombre: v.nombre.trim(),
                fechaInicio: v.fechaInicio,
                sesiones: v.sesiones.trim(),
                estado: v.estado
            });

            actualizarTodo();
            alert("Tratamiento registrado correctamente.");
        }
    );
});



document.getElementById("btnNuevoCaso").addEventListener("click", nuevoCaso);

document.getElementById("buscarCaso").addEventListener("input", e => {
    renderCasos(e.target.value);
});



document.getElementById("buscarPaciente").addEventListener("input", e => {
    renderPacientes(e.target.value);
});

document.querySelectorAll(".menu-item").forEach(b => {
    b.addEventListener("click", () => {
        document.querySelectorAll(".menu-item").forEach(x => {
            x.classList.toggle("active", x === b);
        });

        document.querySelectorAll(".section").forEach(s => {
            s.classList.toggle("active", s.id === b.dataset.section);
        });

        document.querySelector(".app").classList.toggle(
            "home-view",
            b.dataset.section === "inicio"
        );
    });
});

actualizarTodo();
cargarTodoBD();
