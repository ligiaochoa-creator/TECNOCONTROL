# Flujo de trabajo con Git y GitHub

Este procedimiento aplica al repositorio privado **TECNOCONTROL**. Como el proyecto se mantiene en GitHub Free, las revisiones y las reglas de integración se aplican mediante acuerdos del equipo y comprobaciones manuales; GitHub no bloqueará técnicamente los pushes directos a `main` o `develop`.

## 1. Ramas principales

- `main`: versión estable que se conserva para entregas.
- `develop`: rama de integración donde se reúnen los cambios revisados.

## 2. Ramas de trabajo

Cada integrante debe trabajar en la rama del módulo asignado:

| Rama | Módulo / responsabilidad |
| --- | --- |
| `feature/dashboard` | Dashboard — Ligia |
| `feature/clientes-vehiculos` | Clientes y vehículos — Alberto |
| `feature/servicios` | Servicios — Marisol |
| `feature/usuarios` | Usuarios — Sergio |
| `feature/database` | Base de datos — Óscar |
| `feature/qa-tests` | Pruebas — Sergio coordina; todos aportan |
| `feature/cloud` | Configuración y despliegue en Firebase — Alberto |
| `docs/documentacion` | Documentación — Ligia coordina |

Los responsables son una asignación de trabajo; no restringen técnicamente el acceso a carpetas o ramas.

## 3. Procedimiento para cada tarea

1. Actualizar la rama local de trabajo con los cambios recientes de `develop`, coordinando antes cualquier conflicto.
2. Realizar los cambios únicamente en la rama del módulo.
3. Probar el cambio y revisar los archivos modificados.
4. Subir los commits a la misma rama remota.
5. Abrir un Pull Request desde la rama del módulo hacia `develop`.
6. Describir el cambio, indicar el módulo, adjuntar evidencias y solicitar revisión al responsable del módulo o a Ligia.
7. El revisor comprueba el alcance, el código y las pruebas. Si encuentra problemas, los deja como comentarios y el autor los corrige.
8. Después de la revisión manual y la aprobación explícita del responsable, integrar el Pull Request en `develop`.

## 4. Publicación en main

Cuando el equipo considere estable a `develop`:

1. Ejecutar las pruebas de integración acordadas.
2. Revisar que no queden Pull Requests pendientes ni errores conocidos.
3. Abrir un Pull Request desde `develop` hacia `main`.
4. Ligia coordina la revisión final con el equipo.
5. Integrar en `main` únicamente después de la aprobación manual y la validación de la versión.

## 5. Reglas del equipo

- No trabajar directamente sobre `main` ni `develop`.
- No integrar un Pull Request propio sin revisión de otra persona.
- No subir archivos `.env`, contraseñas, tokens, claves privadas ni datos reales sensibles.
- Mantener cada Pull Request enfocado en una tarea o módulo.
- Comunicar cambios que afecten interfaces compartidas, contratos de API o esquema de base de datos antes de implementarlos.
- Resolver conflictos con el responsable del módulo antes de integrar.
- No borrar ramas compartidas sin confirmar que el trabajo fue integrado.

## 6. Importante sobre GitHub Free

Este flujo es un acuerdo operativo, no una protección técnica. En el plan actual, las ramas de este repositorio privado no tienen reglas que obliguen a usar Pull Requests o aprobaciones. Un colaborador con permiso de escritura aún podría hacer push directamente a `main` o `develop`. Por eso, todos deben respetar el procedimiento y la persona administradora debe revisar periódicamente el historial de ambas ramas.

La plantilla de Pull Request está en `.github/PULL_REQUEST_TEMPLATE.md` y se completa automáticamente al abrir solicitudes de incorporación de cambios.
