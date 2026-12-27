# Escuela de Manejo · Gestión

Plataforma para una escuela de manejo con estos módulos:

- **Panel:** indicadores (cobrado del mes, por cobrar, ocupación de horarios, clases de hoy, estudiantes por licencia y sucursal).
- **Estudiantes:** nombre completo, D.I.P (cédula o pasaporte, escrito a mano), tipo de licencia, sucursal, foto del alumno y foto de la cédula o pasaporte.
- **Contabilidad:** costo del curso, pagos (abono o cancelación, forma de pago), saldo, e informe por alumno, grupo o rango de fechas (Excel o imprimir).
- **Horarios:** calendario con feriados de Panamá, vehículos e instructores (propios de cada grupo), inscripción por hora con la lista de estudiantes del más reciente al más antiguo, botón Guardar horario, PDF por auto, **una hoja carta por estudiante** (con firmas) e historial de grupos.
- **Evaluación práctica:** examen de conducción de 100 puntos (aprobado con 70 o más). Se genera un **enlace único de un solo uso** para el instructor, que califica desde su celular y pulsa **Enviar**. En la plataforma aparece como “Por guardar”; tú la revisas y pulsas **Guardar**. Se imprime en PDF, una hoja carta por estudiante.
- **Diplomas:** certificado igual a la plantilla (carta horizontal) con la foto del estudiante. Se genera por grupo, por estudiante o por rango de fechas, con vista previa en la plataforma antes de descargar. Numeración sin ceros (por ejemplo 708-2026) que se reinicia cada año.
- **Reportes:** Excel con NOMBRE COMPLETO, D.I.P, TIPO DE LICENCIA, Fecha de Inicio, Fecha Final, H-Inicio, H-Final, No. Horas, Cantidad de Días, Instructor, Vehículo, Placa, Marca y Sucursal.

## Probarla en un minuto (sin instalar nada)

Abre el archivo `index.html` con doble clic. Funciona en **modo local**: los datos quedan guardados solo en ese navegador de esa computadora. Necesita internet para cargar las fuentes y las herramientas de PDF y Excel.

## Compartirla entre varias personas

Para que varias personas vean y editen la misma información hay que guardar los datos en un lugar común. Usamos **Supabase** (gratis para empezar). Son tres pasos.

### Paso 1. Crear la base de datos (Supabase)

1. Entra a **supabase.com**, pulsa **Start your project** e inicia sesión con tu cuenta de GitHub.
2. Pulsa **New project**. Escribe un nombre (por ejemplo, `autoescuela`), inventa una contraseña de la base de datos (guárdala), elige la región más cercana y el plan **Free**. Pulsa **Create new project** y espera unos 2 minutos.
3. En el menú de la izquierda entra a **SQL Editor** y pulsa **New query**. Abre el archivo `supabase.sql` con el Bloc de notas, copia todo el texto, pégalo y pulsa **Run**. Si aparece un aviso de “destructive operations”, pulsa **Run this query**. Debe decir “Success”. Si ya lo habías hecho antes, repítelo: no borra nada.
4. En el menú de la izquierda entra a **Authentication** y luego a **Sign In / Providers**. Revisa dos cosas y pulsa **Save**:
   - **Allow new users to sign up**: debe estar **activado** (así cada persona puede crear su cuenta en la plataforma).
   - En el proveedor **Email**, **desactiva “Confirm email”** (así la cuenta funciona al instante, sin correo de confirmación).
5. Copia dos datos: pulsa el botón **Connect** (arriba) o entra a **Settings** y luego **API Keys**. Copia la **Project URL** (termina en `.supabase.co`) y la **Publishable key** (empieza con `sb_publishable_`). Si tu proyecto solo muestra las claves antiguas, copia la que dice **anon public**. Nunca uses la que dice *secret* ni *service_role*.
6. Abre el archivo `config.js` con el Bloc de notas y pega los dos datos entre las comillas. Guarda el archivo.

**Ya no hace falta crear usuarios en Supabase.** Las personas se registran dentro de la plataforma (ver “Usuarios y roles”).

### Paso 2. Subir los archivos a GitHub

1. Crea un repositorio nuevo en github.com.
2. Pulsa **Add file > Upload files** y sube `index.html`, `evaluar.html`, `app.js`, `evalcore.js`, `certassets.js`, `config.js` y `README.md`. No hace falta subir `supabase.sql`.
3. Pulsa **Commit changes**.

### Paso 3. Publicar (Netlify o Vercel)

**Netlify:** **Add new site > Import an existing project**, elige tu repositorio de GitHub. Deja vacíos el comando de build y el directorio de publicación, y pulsa **Deploy**.
**Vercel:** **Add New > Project**, elige el repositorio. En *Framework Preset* escoge **Other** y pulsa **Deploy**.

Si prefieres no usar GitHub, en Netlify puedes arrastrar la carpeta completa a **Netlify Drop**.

Al abrir el enlace, el sistema pide correo y contraseña (o crear una cuenta). Cada vez que cambies un archivo en GitHub, el sitio se actualiza solo.

## Diplomas: cómo funcionan

1. En **Ajustes > Diplomas** escribe el nombre del Director General y de la Directora Académica y pulsa **Guardar todos los ajustes** (la barra fija de arriba). Salen debajo de cada firma. Si cambian, sube también la firma de cada uno (por defecto usa las de la plantilla).
2. En esa misma sección, escribe una línea por tipo de licencia con los datos de la Ley No. 146: `LICENCIA | HORAS | ARTÍCULO | NUMERAL` (por ejemplo `ACD | 40 | 12 | 3`). Así se llenan solos al generar el diploma. Si una licencia no está, los escribes a mano en la tabla.
3. En **Diplomas** elige **Grupo**, **Estudiante** o **Rango de fechas**, marca a los estudiantes y revisa horas, artículo y numeral. La foto sale de la ficha del estudiante.
4. Elige la **fecha del diploma**: automática (hoy) o la que tú escribas. El día, mes y año del texto salen de esa fecha.
5. Pulsa **Vista previa**: ves el PDF en la plataforma, con avisos (por ejemplo, estudiantes sin foto). Si todo está bien, pulsa **Descargar PDF y emitir**.
6. Los números se asignan al emitir. En **Ajustes > Diplomas** defines con qué número empieza cada año: por defecto **2026 empieza en 708** (708-2026, 709-2026…), y los años que no estén en la lista empiezan en 1 (1-2027 el 1.º de enero de 2027). Un diploma ya emitido se reimprime con su mismo número (lista “Diplomas emitidos”). Si lo anulas, ese número no se reutiliza.
   - **Un diploma es por estudiante y por licencia.** Si alguien necesita otra licencia semanas o meses después, cambia el campo **“Licencia del diploma”** en la tabla (o la licencia en su ficha) y se emite un **diploma nuevo, con número nuevo**. El anterior se conserva y aparece en “Diplomas emitidos”.
   - Si el estudiante ya tiene el diploma de esa misma licencia, se **reimprime con su mismo número**. La vista previa te avisa cuál es cuál.
7. **Listado en Excel del tiraje:** en la misma pestaña Diplomas. **Excel del último tiraje** baja la lista de los estudiantes del último PDF emitido, y **Excel de los seleccionados** la de los que tengas marcados. Trae solo cuatro columnas, en este orden: NOMBRE COMPLETO, D.I.P, TIPO DE LICENCIA y No. CERTIFICADO. Los que aún no se han emitido salen como “Por emitir”.

## Evaluación práctica: cómo funciona el enlace

1. En **Evaluación práctica**, pulsa **Nueva evaluación**, elige al estudiante y el vehículo (de ahí sale el instructor), la fecha y las horas.
2. Pulsa **Crear enlace**. Cópialo o envíalo por WhatsApp al instructor.
3. El instructor abre el enlace en su celular, califica los 22 criterios y pulsa **Enviar evaluación**. No necesita usuario ni contraseña.
4. Al enviar, el enlace queda sin efecto: si lo abre otra vez dirá que ya fue utilizado. Los enlaces también vencen a los 30 días.
5. En la plataforma, la evaluación pasa a **Por guardar**. Revísala con **Ver** y pulsa **Guardar**.
6. Marca las evaluaciones guardadas y pulsa **Descargar PDF**: sale una hoja carta por estudiante con el formato del examen.

Para que el instructor abra el enlace en **su celular**, la plataforma debe estar publicada en el **modo compartido** (Supabase). En modo local, el enlace sirve solo para **pruebas** en la misma computadora y el mismo navegador: ábrelo ahí, evalúa, y luego pulsa **Actualizar** en la pestaña Evaluación práctica para ver la evaluación enviada. También puedes usar **Evaluar aquí**.

## Usuarios y roles

1. Cuando termines de publicar, **entra tú primero** a la plataforma, pulsa **No tengo cuenta: crear una** y regístrate. **La primera cuenta que se crea es la del Administrador.** Hazlo enseguida, antes de dar el enlace a nadie.
2. Cada persona del equipo entra al mismo enlace y crea su propia cuenta (nombre, correo y contraseña). Su cuenta queda **Pendiente**: no ve nada hasta que la apruebes.
3. En la pestaña **Usuarios** (solo para el Administrador) verás a cada persona nueva. Elige su rol y pulsa **Guardar rol**. También puedes **desactivar** una cuenta (rol “Inactivo”) o **eliminarla**.

| Rol | Qué puede hacer |
|---|---|
| **Administrador** | Todo: usuarios, ajustes, respaldo, contabilidad, horarios, evaluaciones y diplomas. |
| **Captador** | Registrar estudiantes, armar horarios (fechas, vehículos, instructores, inscripciones) y **cobrar** (registrar pagos y ver informes). Crea enlaces de evaluación. No corrige ni borra pagos ya registrados, no emite diplomas ni cambia ajustes. |
| **Académico** | Evaluación práctica (guardarla e imprimirla) y diplomas. Ve estudiantes y reportes. No edita estudiantes, horarios ni dinero. |
| **Cajero** | Contabilidad: cobros, corregir o borrar pagos e informes. Ve estudiantes. Nada más. |

- **Cada cobro queda firmado:** la lista de pagos, el informe contable y el Excel muestran quién lo registró y la fecha y hora exacta. Si un pago se corrige, también queda quién lo corrigió y cuándo.
- Los permisos están protegidos **en la base de datos**, no solo en la pantalla: aunque alguien intente saltarse la plataforma, Supabase rechaza lo que su rol no permite.
- Si alguien olvida su contraseña, el Administrador elimina su cuenta y esa persona crea una nueva.
- En el **modo local** (sin Supabase) no hay cuentas: todo funciona como Administrador. Arriba aparece “Probar como…” para ver cómo se ve la plataforma con cada rol; es solo una vista de prueba.

## Orden recomendado de uso

1. **Ajustes:** escribe tus sucursales y el costo del curso por defecto. El tipo de licencia no se configura: se escribe a mano en la ficha de cada estudiante (A, C, D, ACD...).
2. **Horarios > Vehículos e instructores:** registra los autos con tipo, marca, placa e instructor.
3. **Estudiantes:** inscribe a cada alumno con sus datos y fotos.
4. **Contabilidad:** registra los pagos. La app calcula el saldo y decide si es abono o cancelación.
5. **Horarios:** registra primero los vehículos e instructores del grupo (valen solo para ese grupo; el grupo nuevo empieza en blanco, con opción de copiarlos del anterior). Elige las fechas y toca una hora. Escribe el nombre o la cédula del estudiante: la app trae sus datos (nombre completo, D.I.P, licencia, sucursal y saldo) y lo inscribe en todos los días, en un período de fechas o en días específicos. Debajo del horario ves la lista de estudiantes del grupo. Al terminar el término, archiva el grupo.
6. **Evaluación práctica:** cuando un estudiante esté listo, genera el enlace para su instructor.
7. **Diplomas:** al terminar el curso, genera el diploma de cada estudiante.
8. **Cuando terminen las pruebas:** en **Ajustes > Dejar la plataforma limpia**, borra todos los datos de prueba (pide escribir BORRAR). Conserva los Ajustes.
9. **Reportes y Contabilidad > Informe:** descarga los Excel por alumno, grupo o rango de fechas.

## Cosas importantes

- **Datos personales:** las cédulas y fotos son información sensible. Da usuario solo a quien lo necesite.
- **Horarios en simultáneo:** si dos personas arman el mismo horario al mismo tiempo, el último cambio guardado gana. Conviene que una persona arme los horarios y las demás inscriban estudiantes y registren pagos.
- **Respaldo:** en **Ajustes > Respaldo**, guarda un archivo cada semana. Incluye estudiantes, fotos, pagos y horarios.
- **Feriados:** se calculan solos para cualquier año. Si el Gobierno decreta un día libre adicional (por ejemplo, un puente), márcalo con **Marcar día libre**.
- **Supabase gratuito:** pausa los proyectos que pasan una semana sin uso. Se reactivan entrando al panel de Supabase.
- **Fotos:** se reducen automáticamente de tamaño antes de guardarse.
