# TECNOCONTROL

Proyecto organizado en módulos de frontend, backend, base de datos, pruebas,
documentación y archivos de despliegue en la nube.

## Estructura

```text
TECNOCONTROL/
├── frontend/
│   ├── public/
│   ├── src/
│   ├── components/
│   ├── features/
│   │   ├── dashboard/
│   │   ├── clientes-vehiculos/
│   │   ├── servicios/
│   │   └── usuarios/
│   ├── services/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── backend/
│   ├── src/
│   ├── config/
│   ├── database/
│   ├── modules/
│   │   ├── dashboard/
│   │   ├── clientes-vehiculos/
│   │   ├── servicios/
│   │   └── usuarios/
│   ├── middlewares/
│   ├── app.js
│   └── server.js
├── database/
│   ├── schema.sql
│   └── datos_prueba.sql
├── tests/
│   ├── casos-prueba/
│   ├── evidencias/
│   ├── postman/
│   └── automatizadas/
├── docs/
│   ├── arquitectura/
│   ├── requerimientos/
│   └── manuales/
├── cloud/
├── .gitignore
├── .env.example
└── README.md
```

## Módulos y responsables de referencia

- Dashboard: Ligia.
- Clientes y vehículos: Alberto.
- Servicios: Marisol.
- Usuarios: Sergio.
- Estructura común del backend y base de datos: Oscar.
- Pruebas: Sergio coordina; todos los módulos aportan.
- Documentación: Ligia coordina.

Estos responsables se incluyen como referencia de la matriz compartida.
Confirma con el equipo antes de asignar permisos o proteger ramas.

## Convención de ramas de la matriz compartida

- `main`: versión estable.
- `develop`: integración del trabajo.
- `feature/dashboard`
- `feature/clientes-vehiculos`
- `feature/servicios`
- `feature/usuarios`
- `feature/database`
- `feature/qa-tests`
- `feature/cloud`
- `docs/documentacion`

Las ramas listadas ya se encuentran creadas en GitHub. La rama `main`
conserva la versión estable y `develop` se usa como rama de integración,
de acuerdo con la matriz compartida.

## Configuración local

1. Copiar `.env.example` como `.env`.
2. Completar las variables de entorno con valores locales.
3. No compartir ni versionar el archivo `.env`.
4. Completar la instalación y los comandos de ejecución cuando se definan
   las dependencias y scripts del frontend y backend.

## Estado inicial

Esta es una estructura base: contiene carpetas, archivos de entrada y
marcadores para conservar directorios vacíos en Git. La lógica de negocio,
dependencias, rutas, controladores, tablas y pruebas aún deben implementarse.
