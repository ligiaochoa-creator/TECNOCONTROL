# Convenciones de desarrollo del proyecto TECNOCONTROL

## 1. Componentes compartidos

Los componentes compartidos son elementos de uso general que mantienen la estructura, navegación y presentación uniforme del sistema. Su implementación y modificación deben coordinarse con el equipo para evitar duplicidad de código o cambios que afecten otros módulos.

### 1.1. Sidebar: menú de navegación global

El componente `Sidebar` es el menú principal compartido de TECNOCONTROL.

**Ubicación de los archivos:**
- `frontend/src/components/Sidebar.jsx`: estructura y comportamiento del menú.
- `frontend/src/components/Sidebar.css`: estilos del menú.
- `frontend/src/App.jsx`: integración del Sidebar con los módulos del sistema.

**Reglas de uso:**

1. Todos los módulos deben utilizar el Sidebar existente.
2. No se deben crear menús laterales alternativos ni duplicar sus opciones.
3. Los integrantes no deben modificar directamente `Sidebar.jsx` o `Sidebar.css` sin coordinación previa con el responsable de integración.
4. Las nuevas opciones de navegación deben solicitarse y acordarse con el equipo.
5. Cada integrante debe concentrarse en el desarrollo de su módulo y no alterar la estructura global de navegación.
6. Cualquier ajuste al componente compartido debe probarse para verificar que no afecte los demás módulos.

## 2. Integración de módulos

Cada integrante es responsable de desarrollar y mantener su módulo de acuerdo con la estructura definida para el proyecto.

La integración debe respetar los componentes, servicios, estilos y convenciones compartidas. Los cambios que afecten archivos transversales deben comunicarse antes de incorporarlos.

## 3. Control de cambios en GitHub

- Los avances individuales se publican en la rama de trabajo asignada.
- Los cambios se integran en `develop` para realizar pruebas.
- La rama `main` se mantiene como versión estable y su actualización se realiza mediante el proceso de aprobación definido por el equipo.
- Los cambios sobre componentes compartidos deben incluir una descripción clara de su propósito y alcance en el Pull Request.

**Importante:** el uso de componentes compartidos evita duplicidad, pero su protección en GitHub depende de la revisión de Pull Requests y de las reglas de protección que se configuren en el repositorio.