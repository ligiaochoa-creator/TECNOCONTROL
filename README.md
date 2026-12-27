# TECNOCONTROL

Aplicación web Full-Stack para apoyar la gestión operativa de un taller de mecánica automotriz. TECNOCONTROL centraliza clientes, vehículos, órdenes de servicio, asignaciones de técnicos, catálogo de servicios, mano de obra y cotizaciones, con trazabilidad de los cambios y control de acceso por roles.

> **Estado del despliegue:** el Frontend está publicado en Firebase Hosting. El Backend Node.js/Express y la base de datos MySQL se ejecutan localmente. Para la demostración desde otros dispositivos se habilitó acceso temporal al Backend mediante Cloudflare Quick Tunnel. Este túnel no constituye un alojamiento permanente.

## 1. Acceso al proyecto

- **Aplicación web:** https://tecnocontrol-aca.web.app
- **Repositorio:** privado en GitHub. Solicita acceso a un administrador del equipo.
- **Rama de integración:** `develop`.
- **Rama estable para la entrega final:** `main`.

La URL de Firebase permite cargar el Frontend. Para iniciar sesión y ejecutar operaciones que consultan la API, el Backend debe estar disponible. En el entorno local se utiliza `http://localhost:3000`; para una demostración remota se configura temporalmente mediante Cloudflare Quick Tunnel.

## 2. Módulos funcionales

El proyecto conserva cuatro módulos funcionales principales, con funcionalidades complementarias integradas en ellos:

| Módulo principal | Funcionalidades |
|---|---|
| **Dashboard** | Indicadores operativos, órdenes por estado, vehículos listos para entregar, alertas de demora y carga de trabajo por técnico. Incluye filtros de periodo, estado y técnico. |
| **Clientes y vehículos** | Registro, consulta y actualización de clientes y vehículos; asociación entre ambos y consulta de información relacionada. |
| **Órdenes de servicio y gestión de servicios** | Registro y seguimiento de órdenes, diagnóstico, trabajo realizado, estados, asignaciones e historial de técnicos, repuestos aportados por el cliente, catálogo de servicios, tarifa por hora y cotizaciones de mano de obra iniciales y adicionales. |
| **Usuarios y roles** | Autenticación, gestión de usuarios, activación/desactivación de cuentas y control de permisos para Administrador, Recepcionista, Técnico y Consulta. |

La interfaz utiliza ventanas modales para formularios, fichas de detalle, confirmaciones y acciones contextuales.

## 3. Reglas de negocio principales

- El documento de cada cliente y la placa de cada vehículo deben ser únicos.
- El correo de usuario es obligatorio y único.
- Una orden identifica al cliente que solicita la atención, al vehículo intervenido y su estado.
- La anulación conserva la orden y requiere fecha y motivo.
- Solo un usuario activo con rol Técnico puede recibir asignaciones.
- Una orden puede tener varias asignaciones históricas, pero como máximo una asignación activa simultáneamente.
- No se permite desactivar ni cambiar el rol de un técnico que conserva asignaciones activas.
- Los servicios del catálogo tienen nombre único, descripción, horas estándar y estado activo/inactivo.
- La tarifa base por hora es configurable por el Administrador. El script maestro incorpora una tarifa inicial de **$60.000 COP por hora**.
- El valor de mano de obra se calcula con la cantidad, las horas estándar y la tarifa aplicada.
- Las cotizaciones pueden ser iniciales o adicionales y conservan versiones, detalles, respuesta, usuario y fecha.
- Cada cotización conserva una fotografía histórica de nombres, horas, tarifa y subtotales; cambiar posteriormente el catálogo o la tarifa no debe modificar cotizaciones anteriores.
- Los repuestos aportados por el cliente se registran por separado. El alcance actual no incluye inventario, compras ni ventas de repuestos.
- Las contraseñas se almacenan como hash y las cuentas iniciales pueden exigir cambio de contraseña.

## 4. Arquitectura y tecnologías

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React 19, Vite 8, Bootstrap 5, Recharts y lucide-react | Interfaz, navegación, formularios, modales, gráficos y consumo de API REST. |
| Backend | Node.js, Express 5, mysql2, dotenv, bcryptjs y jsonwebtoken | API REST, autenticación JWT, autorización, validaciones y reglas de negocio. |
| Base de datos | MySQL 8.0.16 o superior | Persistencia relacional, claves, índices, restricciones y triggers. |
| Hosting del Frontend | Firebase Hosting, plan Spark | Publicación de los archivos estáticos generados por Vite. |
| Acceso remoto temporal | Cloudflare Quick Tunnel | Exposición HTTPS temporal del Backend local para pruebas y demostraciones. |
| Control de versiones | Git y GitHub | Ramas de trabajo, commits, Pull Requests y revisión de cambios. |

### Modelo de datos

La base de datos se denomina `tecnocontrol_db` y el script maestro define **15 tablas**:

`rol`, `usuarios`, `cliente`, `vehiculo`, `cliente_vehiculo`, `estado_servicio`, `orden_servicio`, `servicio_tecnico`, `historial_orden`, `repuestos_cliente`, `servicio`, `configuracion_taller`, `orden_servicio_detalle`, `cotizacion` y `cotizacion_detalle`.

El esquema incorpora claves primarias y foráneas, restricciones de integridad, índices y tres triggers para validar asignaciones y proteger técnicos con asignaciones activas.

**Script maestro:** `database/tecnocontrol_db.sql`  
**Diagrama ER:** `database/tecnocontrol_diagrama_er.svg`

> **Advertencia:** `database/tecnocontrol_db.sql` es un script de instalación limpia/reconstrucción. Elimina y vuelve a crear las tablas del proyecto en `tecnocontrol_db`. No lo ejecutes sobre una base con información que necesites conservar. Para una base existente, realiza primero un respaldo verificado y utiliza una migración aditiva independiente.

## 5. Requisitos para ejecutar localmente

- Git.
- Node.js y npm. El entorno de desarrollo en el que se verificó el proyecto utilizó Node.js 26.15.0 y npm 11.21.3.
- MySQL Server 8.0.16 o superior. Se utilizó MySQL 8.0.46 durante la validación del modelo.
- MySQL Workbench es opcional y puede utilizarse para importar el script y administrar la base de datos.
- Visual Studio Code u otro editor es opcional.

Cada integrante debe tener acceso al repositorio privado y trabajar en su propia rama asignada.

## 6. Clonar y preparar el proyecto

### 6.1. Clonar `develop`

Desde PowerShell o una terminal:

```powershell
git clone -b develop <URL_DEL_REPOSITORIO>
cd TECNOCONTROL
```

Sustituye `<URL_DEL_REPOSITORIO>` por la dirección HTTPS del repositorio privado, disponible en GitHub mediante **Code > HTTPS**.

### 6.2. Cambiar a la rama personal

Las ramas personales del equipo son:

- `feature/ligia`
- `feature/alberto`
- `feature/marisol`
- `feature/oscar`
- `feature/sergio`

Después de clonar, cada integrante debe cambiar a su propia rama. Ejemplo para Ligia:

```powershell
git fetch origin
git switch --track origin/feature/ligia
```

Los demás integrantes deben reemplazar `feature/ligia` por su rama personal. No se debe desarrollar directamente en `develop` ni en `main`.

### 6.3. Instalar dependencias

Instala las dependencias de cada aplicación por separado:

```powershell
cd backend
npm install
cd ..\frontend
npm install
cd ..
```

No es necesario subir `node_modules` al repositorio.

## 7. Configurar MySQL y el Backend

### 7.1. Crear la base de datos

1. Inicia el servicio MySQL local.
2. Abre `database/tecnocontrol_db.sql` en MySQL Workbench.
3. Verifica que se trate de una base nueva o que exista un respaldo recuperable.
4. Ejecuta el script maestro para crear `tecnocontrol_db`, las 15 tablas, los catálogos iniciales y los tres triggers.

El script no incorpora clientes, vehículos ni órdenes de prueba. Los datos operativos deben crearse durante la demostración o mediante datos de prueba controlados.

### 7.2. Crear el archivo de entorno del Backend

El Backend lee las variables desde `backend/.env`, según `backend/config/env.js`.

En la raíz del repositorio, copia la plantilla de ejemplo:

```powershell
Copy-Item .\.env.example .\backend\.env
```

Edita `backend/.env` y completa los valores correspondientes a tu instalación local. Como mínimo, revisa estas variables:

```env
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=USUARIO_MYSQL_LOCAL
DB_PASSWORD=CLAVE_MYSQL_LOCAL
DB_NAME=tecnocontrol_db
PORT=3000
ADMIN_INITIAL_EMAIL=admin.local@tecnocontrol.com
ADMIN_INITIAL_PASSWORD=DEFINIR_CLAVE_INICIAL_SEGURA
JWT_SECRET=GENERAR_SECRETO_ALEATORIO_LARGO
JWT_EXPIRES_IN=8h
```

- Ajusta `DB_PORT` al puerto real de tu instalación MySQL. En algunos equipos puede ser `3306`; el valor `3307` es el utilizado en el entorno local de referencia.
- Define una contraseña inicial de administrador de al menos 10 caracteres.
- Usa un valor aleatorio, privado y robusto para `JWT_SECRET`.
- No reutilices las credenciales de otro integrante.
- Nunca publiques `backend/.env`, contraseñas, tokens ni secretos.

El servidor crea el usuario administrador inicial si el correo configurado todavía no existe. La contraseña se almacena como hash. Si el usuario ya existe, el proceso no modifica sus credenciales.

### 7.3. Iniciar el Backend

Desde la raíz:

```powershell
cd backend
npm start
```

El servidor utiliza el puerto definido en `PORT` y, antes de escuchar solicitudes, comprueba la conexión a MySQL e inicializa el administrador si corresponde.

En otra terminal se puede comprobar el endpoint de salud:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Respuesta esperada: `status: OK` y el mensaje de funcionamiento de la API.

## 8. Iniciar el Frontend local

Abre otra terminal desde la raíz del repositorio:

```powershell
cd frontend
npm run dev
```

Vite mostrará la dirección local, normalmente `http://localhost:5173`.

El archivo `frontend/src/services/api.js` utiliza `VITE_API_URL` cuando está definida y, si no existe, emplea `http://localhost:3000`. Por ello, no se requiere un archivo `.env` del Frontend para el desarrollo local básico.

Para verificar una compilación de producción:

```powershell
npm run build
```

Para ejecutar el linter:

```powershell
npm run lint
```

## 9. Pruebas automatizadas del Backend

Las pruebas se ejecutan con Jest y Supertest. Desde la carpeta `backend`:

```powershell
npm test
```

También está disponible el modo de observación:

```powershell
npm run test:watch
```

Las suites incluidas son:

| Archivo | Alcance principal |
|---|---|
| `tests/api.test.js` | Endpoint de salud y rechazo de rutas privadas sin token. |
| `tests/auth.test.js` | Validaciones del flujo de cambio de contraseña. |
| `tests/cotizaciones.test.js` | Creación de cotizaciones adicionales, cálculos de mano de obra y respuesta del cliente, utilizando consultas SQL simuladas. |
| `tests/modulos.test.js` | Verificaciones de módulos del Backend. |

En la ejecución documentada durante el desarrollo se obtuvieron **4 suites aprobadas y 37 pruebas aprobadas**. Este resultado corresponde al entorno local verificado. Algunas pruebas utilizan mocks de consultas SQL, por lo que no sustituyen pruebas integrales contra una instancia real de MySQL.

## 10. Publicación del Frontend en Firebase Hosting

El proyecto Firebase asociado es `tecnocontrol-aca` y el sitio publicado es:

https://tecnocontrol-aca.web.app

La configuración de Hosting se encuentra en `firebase.json`:

- Directorio público: `frontend/dist`.
- Reescritura de rutas SPA hacia `/index.html`.
- Proyecto predeterminado: `tecnocontrol-aca`, definido en `.firebaserc`.

Para publicar una nueva compilación:

1. Instala Firebase CLI si aún no está instalada:

   ```powershell
   npm install -g firebase-tools
   ```

2. Inicia sesión con una cuenta autorizada:

   ```powershell
   firebase login
   ```

3. Desde `frontend`, compila:

   ```powershell
   npm run build
   ```

4. Regresa a la raíz del repositorio y despliega:

   ```powershell
   cd ..
   firebase deploy --only hosting
   ```

La publicación documentada utiliza Firebase Hosting en el plan Spark. El Frontend está alojado en Firebase; esto no significa que el Backend ni MySQL estén desplegados allí.

## 11. Demostración desde otros dispositivos con Cloudflare Quick Tunnel

Para permitir que un celular u otro computador acceda temporalmente al Backend que sigue ejecutándose en tu equipo, se utilizó Cloudflare Quick Tunnel.

### 11.1. Requisitos

- MySQL local iniciado.
- Backend iniciado y respondiendo en `http://localhost:3000`.
- `cloudflared` instalado en Windows.
- Conexión a Internet.

La instalación de `cloudflared` se obtiene desde la documentación oficial: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/.

### 11.2. Iniciar el túnel

Abre una terminal adicional, sin cerrar la terminal del Backend:

```powershell
cloudflared tunnel --url http://localhost:3000
```

Cloudflare mostrará una URL temporal similar a:

```text
https://<nombre-aleatorio>.trycloudflare.com
```

Copia la URL que genera tu ejecución. No reutilices una URL antigua: Quick Tunnel genera una dirección temporal y puede cambiar al recrearlo.

### 11.3. Verificar el acceso HTTPS

Desde PowerShell, reemplaza `<URL_TEMPORAL>` por la dirección generada:

```powershell
Invoke-RestMethod https://<URL_TEMPORAL>/api/health
```

La respuesta debe indicar que la API funciona correctamente.

### 11.4. Compilar el Frontend apuntando al túnel

En una terminal de PowerShell:

```powershell
cd frontend
$env:VITE_API_URL = "https://<URL_TEMPORAL>"
npm run build
cd ..
firebase deploy --only hosting
```

No agregues `/api/health` al valor de `VITE_API_URL`; debe configurarse la URL base del Backend. La variable asignada con `$env:` aplica a esa sesión de PowerShell y se incorpora a la compilación de Vite.

Después del despliegue, abre https://tecnocontrol-aca.web.app desde el dispositivo de prueba e intenta iniciar sesión con una cuenta de demostración.

### 11.5. Limitaciones y seguridad del túnel

- Quick Tunnel es temporal y se utiliza para desarrollo y demostración; no es un alojamiento permanente ni ofrece garantía de disponibilidad.
- El computador, MySQL, Backend y proceso `cloudflared` deben permanecer activos mientras dure la demostración.
- Si se cierra o recrea el túnel, puede cambiar la URL. En ese caso hay que asignar la nueva `VITE_API_URL`, compilar y desplegar nuevamente el Frontend.
- Mientras el túnel está activo, la API es accesible desde Internet. Utiliza datos de demostración y evita exponer información personal o de clientes.
- No expongas el puerto de MySQL a Internet. El acceso a la base de datos debe mantenerse desde el Backend local.
- El código actual configura CORS mediante `app.use(cors())`. Antes de utilizar el túnel con usuarios externos o datos reales, restringe los orígenes permitidos al dominio de Firebase y a los orígenes locales necesarios. CORS no sustituye la autenticación JWT ni la autorización por roles.
- No coloques contraseñas, tokens o secretos en variables `VITE_`; esos valores quedan incluidos en los archivos JavaScript públicos.

## 12. Rutas principales de la API

Todas las rutas funcionales se encuentran bajo el prefijo `/api`.

| Recurso | Rutas representativas |
|---|---|
| Salud | `GET /api/health` |
| Autenticación | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Dashboard | `GET /api/dashboard`, `GET /api/dashboard/resumen` |
| Usuarios | `GET /api/usuarios`, `POST /api/usuarios`, `PUT /api/usuarios/:id`, `PATCH /api/usuarios/:id/estado` |
| Clientes y vehículos | `GET /api/clientes-vehiculos`, `GET /api/clientes-vehiculos/buscar`, `POST /api/clientes-vehiculos/clientes`, `POST /api/clientes-vehiculos/vehiculos` |
| Órdenes | `GET /api/ordenes`, `POST /api/ordenes`, `GET /api/ordenes/:id/detalle`, actualización de estado, anulación, asignaciones, observaciones y repuestos aportados. |
| Catálogo y configuración | `GET /api/catalogo/servicios`, `POST /api/catalogo/servicios`, `PUT /api/catalogo/servicios/:id`, `GET /api/catalogo/configuracion`, `PUT /api/catalogo/configuracion` |

Las rutas privadas requieren autenticación y aplican permisos según el rol. Para conocer el contrato y las validaciones exactas, consulta los archivos `*.routes.js` y `*.controller.js` de cada módulo.

## 13. Flujo de trabajo con Git y GitHub

- `main`: rama estable reservada para la entrega final.
- `develop`: rama de integración del equipo.
- `feature/ligia`, `feature/alberto`, `feature/marisol`, `feature/oscar` y `feature/sergio`: ramas personales de trabajo.

Flujo recomendado:

1. Actualizar la información remota: `git fetch origin`.
2. Trabajar en la rama personal asignada.
3. Probar los cambios antes de crear el commit.
4. Crear commits descriptivos y subirlos a la rama personal.
5. Abrir un Pull Request desde la rama personal hacia `develop`.
6. Solicitar revisión y aprobación de otro integrante.
7. Integrar en `develop` después de la revisión.
8. Llevar `develop` a `main` únicamente cuando el equipo autorice la entrega final.

Ejemplo de publicación de cambios:

```powershell
git status
git add .
git commit -m "feat: descripcion del cambio"
git push origin feature/<integrante>
```

Consulta `docs/flujo-trabajo-git.md` y `docs/CONVENCIONES_DESARROLLO.md` para las convenciones completas.

**Nota sobre GitHub Free:** las aprobaciones y el uso de Pull Requests son el procedimiento acordado por el equipo. No asumas que GitHub bloqueará técnicamente todos los pushes directos a las ramas privadas; verifica la configuración de protección disponible en el repositorio.

## 14. Seguridad y buenas prácticas

- Nunca publiques `.env`, contraseñas, JWT secretos, tokens ni credenciales.
- Comparte únicamente plantillas de ejemplo con valores ficticios.
- No utilices datos personales reales en las pruebas ni en la demostración pública.
- Mantén autenticación, autorización por roles y validaciones del Backend.
- No expongas MySQL directamente a Internet.
- Haz respaldo antes de ejecutar scripts de reconstrucción o cambios destructivos.
- No subas `node_modules`, `dist`, archivos de respaldo ni datos operativos al repositorio.
- Revisa `git status` antes de cada commit.

## 15. Documentación relacionada

- `docs/flujo-trabajo-git.md`: procedimiento de ramas y Pull Requests.
- `docs/CONVENCIONES_DESARROLLO.md`: convenciones de componentes y desarrollo.
- `database/tecnocontrol_db.sql`: script maestro del modelo de datos.
- `database/tecnocontrol_diagrama_er.svg`: diagrama entidad-relación.

## 16. Alcance actual y trabajo pendiente

**Implementado y verificado:** Frontend publicado en Firebase Hosting, Backend Node.js/Express ejecutándose localmente, base MySQL local, endpoint de salud accesible mediante Quick Tunnel durante la demostración, y pruebas automatizadas locales con 4 suites y 37 pruebas aprobadas.

**Pendiente para una operación permanente desde Internet:** alojar el Backend y la base de datos en infraestructura accesible de forma segura, configurar HTTPS/CORS de producción, administrar secretos en el entorno servidor y ejecutar pruebas integrales de extremo a extremo con la base de datos desplegada.

La arquitectura temporal con Cloudflare permite realizar una demostración remota mientras el computador del equipo permanece encendido. No debe describirse como un despliegue Full-Stack permanente en la nube.

---

**TECNOCONTROL | Ingeniería Web | Actividad de Conocimiento Aplicado (ACA)**
