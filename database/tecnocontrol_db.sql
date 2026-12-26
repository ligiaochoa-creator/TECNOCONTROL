/* ============================================================================
   TECNOCONTROL | SCRIPT MAESTRO DE BASE DE DATOS
   Motor requerido: MySQL 8.0.16 o superior
   Base de datos: tecnocontrol_db

   CONTENIDO
   - Estructura principal: roles, usuarios, clientes y vehiculos.
   - Ordenes de servicio, asignaciones e historial.
   - Repuestos aportados por el cliente.
   - Catalogo de servicios y tarifa por hora configurable.
   - Cotizaciones iniciales y adicionales de mano de obra.
   - Restricciones, indices, claves foraneas y triggers de negocio.

   ADVERTENCIA: SCRIPT DE INSTALACION LIMPIA / RECONSTRUCCION.
   Este archivo ELIMINA las tablas del proyecto existentes en tecnocontrol_db
   y las crea nuevamente. Se perderan los registros almacenados en ellas.
   Ejecutar solamente en una base nueva o despues de realizar un respaldo
   y confirmar que se puede borrar la informacion existente.

   Para actualizar una base que ya contiene informacion, NO ejecutar este
   script. Se requiere una migracion aditiva independiente.

   No incluye usuarios, clientes, vehiculos ni ordenes de prueba.
   El administrador inicial lo crea el backend mediante ADMIN_INITIAL_PASSWORD
   definido en backend/.env. La contrasena se almacena mediante bcrypt.
   Los usuarios nuevos quedan con debe_cambiar_password = 1.
   ============================================================================ */

CREATE DATABASE IF NOT EXISTS tecnocontrol_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE tecnocontrol_db;

SET FOREIGN_KEY_CHECKS = 0;

-- Tablas dependientes de cotizaciones, servicios y ordenes.
DROP TABLE IF EXISTS cotizacion_detalle;
DROP TABLE IF EXISTS cotizacion;
DROP TABLE IF EXISTS orden_servicio_detalle;
DROP TABLE IF EXISTS configuracion_taller;
DROP TABLE IF EXISTS servicio;

-- Tablas base.
DROP TABLE IF EXISTS repuestos_cliente;
DROP TABLE IF EXISTS historial_orden;
DROP TABLE IF EXISTS servicio_tecnico;
DROP TABLE IF EXISTS orden_servicio;
DROP TABLE IF EXISTS cliente_vehiculo;
DROP TABLE IF EXISTS vehiculo;
DROP TABLE IF EXISTS cliente;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS estado_servicio;
DROP TABLE IF EXISTS rol;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. CATALOGOS
-- ============================================================================

CREATE TABLE rol (
    id_rol INT NOT NULL AUTO_INCREMENT,
    nombre_rol VARCHAR(50) NOT NULL,
    descripcion TEXT DEFAULT NULL,
    PRIMARY KEY (id_rol),
    CONSTRAINT uq_rol_nombre UNIQUE (nombre_rol)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO rol (id_rol, nombre_rol, descripcion) VALUES
    (1, 'Administrador', 'Gestion general del sistema y administracion de usuarios.'),
    (2, 'Recepcionista', 'Registro de clientes, vehiculos y ordenes de servicio.'),
    (3, 'Técnico', 'Atencion y actualizacion de ordenes de servicio asignadas.'),
    (4, 'Consulta', 'Acceso de solo lectura a la informacion del sistema.');

CREATE TABLE estado_servicio (
    id_estado INT NOT NULL AUTO_INCREMENT,
    estado VARCHAR(30) NOT NULL,
    PRIMARY KEY (id_estado),
    CONSTRAINT uq_estado_servicio_nombre UNIQUE (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Los identificadores se mantienen fijos porque la regla de anulacion
-- de ordenes utiliza id_estado = 7.
INSERT INTO estado_servicio (id_estado, estado) VALUES
    (1, 'REGISTRADA'),
    (2, 'EN_DIAGNOSTICO'),
    (3, 'EN_REPARACION'),
    (4, 'PENDIENTE_DE_REPUESTOS'),
    (5, 'FINALIZADA'),
    (6, 'ENTREGADA'),
    (7, 'ANULADA');

-- ============================================================================
-- 2. USUARIOS Y CLIENTES
-- ============================================================================

CREATE TABLE usuarios (
    id_usuario INT NOT NULL AUTO_INCREMENT,
    id_rol INT NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    debe_cambiar_password TINYINT(1) NOT NULL DEFAULT 1,
    estado ENUM('ACTIVO', 'INACTIVO') NOT NULL DEFAULT 'ACTIVO',
    PRIMARY KEY (id_usuario),
    CONSTRAINT uq_usuarios_correo UNIQUE (correo),
    KEY idx_usuarios_rol (id_rol),
    CONSTRAINT fk_usuarios_rol
        FOREIGN KEY (id_rol) REFERENCES rol (id_rol)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE cliente (
    id_cliente INT NOT NULL AUTO_INCREMENT,
    documento INT NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    telefono VARCHAR(30) DEFAULT NULL,
    correo VARCHAR(100) DEFAULT NULL,
    PRIMARY KEY (id_cliente),
    CONSTRAINT uq_cliente_documento UNIQUE (documento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE vehiculo (
    id_vehiculo INT NOT NULL AUTO_INCREMENT,
    placa VARCHAR(20) NOT NULL,
    marca VARCHAR(20) NOT NULL,
    linea VARCHAR(50) NOT NULL,
    modelo INT NOT NULL,
    PRIMARY KEY (id_vehiculo),
    CONSTRAINT uq_vehiculo_placa UNIQUE (placa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Un cliente puede tener varios vehiculos. La asociacion se conserva
-- y puede marcarse INACTIVA sin borrar el registro historico.
CREATE TABLE cliente_vehiculo (
    id_cliente_vehiculo INT NOT NULL AUTO_INCREMENT,
    id_cliente INT NOT NULL,
    id_vehiculo INT NOT NULL,
    fecha_asociacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado ENUM('ACTIVO', 'INACTIVO') NOT NULL DEFAULT 'ACTIVO',
    PRIMARY KEY (id_cliente_vehiculo),
    CONSTRAINT uq_cliente_vehiculo UNIQUE (id_cliente, id_vehiculo),
    KEY idx_cliente_vehiculo_cliente_estado (id_cliente, estado),
    KEY idx_cliente_vehiculo_vehiculo (id_vehiculo),
    CONSTRAINT fk_cliente_vehiculo_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
    CONSTRAINT fk_cliente_vehiculo_vehiculo
        FOREIGN KEY (id_vehiculo) REFERENCES vehiculo (id_vehiculo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================================
-- 3. CATALOGO DE SERVICIOS Y CONFIGURACION DEL TALLER
-- ============================================================================

-- Catalogo administrable: las horas estandar sirven como base para cotizar.
CREATE TABLE servicio (
    id_servicio INT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(120) NOT NULL,
    descripcion VARCHAR(500) DEFAULT NULL,
    horas_estandar DECIMAL(6,2) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_servicio),
    CONSTRAINT uq_servicio_nombre UNIQUE (nombre),
    CONSTRAINT chk_servicio_horas CHECK (horas_estandar > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Configuracion singleton: solo se permite el registro con id_configuracion = 1.
CREATE TABLE configuracion_taller (
    id_configuracion TINYINT NOT NULL,
    tarifa_hora DECIMAL(12,2) NOT NULL,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    actualizado_por INT DEFAULT NULL,
    PRIMARY KEY (id_configuracion),
    CONSTRAINT chk_configuracion_unica CHECK (id_configuracion = 1),
    CONSTRAINT chk_tarifa_hora CHECK (tarifa_hora > 0),
    CONSTRAINT fk_configuracion_usuario
        FOREIGN KEY (actualizado_por) REFERENCES usuarios (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Tarifa inicial del taller: el administrador podra modificarla desde el sistema.
INSERT INTO configuracion_taller (id_configuracion, tarifa_hora)
VALUES (1, 60000.00);

-- ============================================================================
-- 4. ORDENES DE SERVICIO Y ASIGNACION DE TECNICOS
-- ============================================================================

CREATE TABLE orden_servicio (
    id_orden_serv INT NOT NULL AUTO_INCREMENT,
    id_cliente INT NOT NULL,
    id_vehiculo INT NOT NULL,
    id_estado INT NOT NULL,
    fecha_ingreso DATETIME NOT NULL,
    diagnostico TEXT DEFAULT NULL,
    trabajo_realizado TEXT DEFAULT NULL,
    repuestos_aportados TEXT DEFAULT NULL,
    precio_mano_obra DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    -- El backend debe establecer 1 al crear ordenes que requieren cotizacion.
    -- DEFAULT 0 conserva compatibilidad con ordenes anteriores en migraciones.
    cotizacion_requerida TINYINT(1) NOT NULL DEFAULT 0,
    fecha_anulacion DATETIME DEFAULT NULL,
    motivo_anulacion TEXT DEFAULT NULL,
    observaciones VARCHAR(500) DEFAULT NULL,
    fecha_finalizacion DATETIME DEFAULT NULL,
    fecha_entrega DATETIME DEFAULT NULL,
    PRIMARY KEY (id_orden_serv),
    KEY idx_orden_cliente (id_cliente),
    KEY idx_orden_vehiculo (id_vehiculo),
    KEY idx_orden_estado (id_estado),
    KEY idx_orden_fecha_ingreso (fecha_ingreso),
    CONSTRAINT fk_orden_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
    CONSTRAINT fk_orden_vehiculo
        FOREIGN KEY (id_vehiculo) REFERENCES vehiculo (id_vehiculo),
    CONSTRAINT fk_orden_estado
        FOREIGN KEY (id_estado) REFERENCES estado_servicio (id_estado),
    CONSTRAINT chk_orden_anulacion CHECK (
        (id_estado = 7
            AND fecha_anulacion IS NOT NULL
            AND motivo_anulacion IS NOT NULL
            AND TRIM(motivo_anulacion) <> '')
        OR
        (id_estado <> 7
            AND fecha_anulacion IS NULL
            AND motivo_anulacion IS NULL)
    ),
    CONSTRAINT chk_precio_mano_obra CHECK (precio_mano_obra >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE servicio_tecnico (
    id_servicio_tecnico INT NOT NULL AUTO_INCREMENT,
    id_usuario INT NOT NULL,
    id_orden_serv INT NOT NULL,
    fecha_asignacion DATETIME NOT NULL,
    fecha_finalizacion DATETIME DEFAULT NULL,
    actividad_realizada TEXT DEFAULT NULL,
    estado_asignacion ENUM('ACTIVA', 'FINALIZADA', 'CANCELADA') NOT NULL DEFAULT 'ACTIVA',
    orden_activa_id INT GENERATED ALWAYS AS (
        CASE WHEN estado_asignacion = 'ACTIVA' THEN id_orden_serv ELSE NULL END
    ) STORED,
    PRIMARY KEY (id_servicio_tecnico),
    CONSTRAINT uq_una_asignacion_activa UNIQUE (orden_activa_id),
    KEY idx_servicio_tecnico_usuario (id_usuario),
    KEY idx_servicio_tecnico_orden (id_orden_serv),
    CONSTRAINT fk_servicio_tecnico_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario),
    CONSTRAINT fk_servicio_tecnico_orden
        FOREIGN KEY (id_orden_serv) REFERENCES orden_servicio (id_orden_serv)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================================
-- 5. DETALLE DE MANO DE OBRA Y COTIZACIONES
-- ============================================================================

-- Detalle de mano de obra asociado a la orden. Conserva la tarifa aplicada.
CREATE TABLE orden_servicio_detalle (
    id_detalle INT NOT NULL AUTO_INCREMENT,
    id_orden_serv INT NOT NULL,
    id_servicio INT DEFAULT NULL,
    nombre_servicio VARCHAR(120) NOT NULL,
    cantidad DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    horas_estandar DECIMAL(6,2) NOT NULL,
    tarifa_hora DECIMAL(12,2) NOT NULL,
    subtotal_mano_obra DECIMAL(12,2) NOT NULL,
    fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_detalle),
    KEY idx_orden_detalle_orden (id_orden_serv),
    KEY idx_orden_detalle_servicio (id_servicio),
    CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_horas CHECK (horas_estandar > 0),
    CONSTRAINT chk_detalle_tarifa CHECK (tarifa_hora > 0),
    CONSTRAINT chk_detalle_subtotal CHECK (subtotal_mano_obra >= 0),
    CONSTRAINT fk_detalle_orden
        FOREIGN KEY (id_orden_serv) REFERENCES orden_servicio (id_orden_serv),
    CONSTRAINT fk_detalle_servicio
        FOREIGN KEY (id_servicio) REFERENCES servicio (id_servicio) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Cada cotizacion conserva la tarifa y el total vigentes al momento de crearla.
CREATE TABLE cotizacion (
    id_cotizacion INT NOT NULL AUTO_INCREMENT,
    id_orden_serv INT NOT NULL,
    numero_version INT NOT NULL,
    tipo ENUM('INICIAL', 'ADICIONAL') NOT NULL DEFAULT 'INICIAL',
    estado ENUM('PENDIENTE_APROBACION', 'APROBADA', 'RECHAZADA') NOT NULL DEFAULT 'PENDIENTE_APROBACION',
    tarifa_hora DECIMAL(12,2) NOT NULL,
    total_mano_obra DECIMAL(12,2) NOT NULL,
    observaciones TEXT DEFAULT NULL,
    creado_por INT DEFAULT NULL,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_respuesta DATETIME DEFAULT NULL,
    respondido_por INT DEFAULT NULL,
    observacion_respuesta VARCHAR(500) DEFAULT NULL,
    PRIMARY KEY (id_cotizacion),
    CONSTRAINT uq_cotizacion_version UNIQUE (id_orden_serv, numero_version),
    KEY idx_cotizacion_orden_estado (id_orden_serv, estado),
    CONSTRAINT chk_cotizacion_version CHECK (numero_version > 0),
    CONSTRAINT chk_cotizacion_tarifa CHECK (tarifa_hora > 0),
    CONSTRAINT chk_cotizacion_total CHECK (total_mano_obra >= 0),
    CONSTRAINT fk_cotizacion_orden FOREIGN KEY (id_orden_serv)
        REFERENCES orden_servicio (id_orden_serv),
    CONSTRAINT fk_cotizacion_creador FOREIGN KEY (creado_por)
        REFERENCES usuarios (id_usuario),
    CONSTRAINT fk_cotizacion_respondedor FOREIGN KEY (respondido_por)
        REFERENCES usuarios (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Los nombres, horas y tarifas se guardan como fotografia historica de la cotizacion.
CREATE TABLE cotizacion_detalle (
    id_cotizacion_detalle INT NOT NULL AUTO_INCREMENT,
    id_cotizacion INT NOT NULL,
    id_servicio INT DEFAULT NULL,
    nombre_servicio VARCHAR(120) NOT NULL,
    descripcion VARCHAR(500) DEFAULT NULL,
    cantidad DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    horas_estandar DECIMAL(6,2) NOT NULL,
    tarifa_hora DECIMAL(12,2) NOT NULL,
    subtotal_mano_obra DECIMAL(12,2) NOT NULL,
    fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_cotizacion_detalle),
    KEY idx_cotizacion_detalle_cotizacion (id_cotizacion),
    KEY idx_cotizacion_detalle_servicio (id_servicio),
    CONSTRAINT chk_cotizacion_detalle_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_cotizacion_detalle_horas CHECK (horas_estandar > 0),
    CONSTRAINT chk_cotizacion_detalle_tarifa CHECK (tarifa_hora > 0),
    CONSTRAINT chk_cotizacion_detalle_subtotal CHECK (subtotal_mano_obra >= 0),
    CONSTRAINT fk_cotizacion_detalle_cotizacion FOREIGN KEY (id_cotizacion)
        REFERENCES cotizacion (id_cotizacion) ON DELETE CASCADE,
    CONSTRAINT fk_cotizacion_detalle_servicio FOREIGN KEY (id_servicio)
        REFERENCES servicio (id_servicio) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- historial_orden utiliza OBSERVACION para registrar envio, aprobacion o
-- rechazo de la cotizacion sin modificar el ENUM ni el ciclo de vida de la orden.

-- ============================================================================
-- 6. HISTORIAL Y REPUESTOS APORTADOS POR EL CLIENTE
-- ============================================================================

CREATE TABLE historial_orden (
    id_historial INT NOT NULL AUTO_INCREMENT,
    id_orden_serv INT NOT NULL,
    tipo_evento ENUM('CAMBIO_ESTADO', 'OBSERVACION') NOT NULL,
    estado_anterior VARCHAR(30) DEFAULT NULL,
    estado_nuevo VARCHAR(30) DEFAULT NULL,
    observacion TEXT DEFAULT NULL,
    id_usuario INT DEFAULT NULL,
    fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial),
    KEY idx_historial_orden_fecha (id_orden_serv, fecha_registro),
    KEY idx_historial_usuario (id_usuario),
    CONSTRAINT fk_historial_orden
        FOREIGN KEY (id_orden_serv) REFERENCES orden_servicio (id_orden_serv),
    CONSTRAINT fk_historial_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE repuestos_cliente (
    id_repuesto_cliente INT NOT NULL AUTO_INCREMENT,
    id_orden_serv INT NOT NULL,
    descripcion VARCHAR(200) NOT NULL,
    cantidad INT NOT NULL,
    observaciones TEXT DEFAULT NULL,
    id_usuario INT DEFAULT NULL,
    fecha_recepcion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_repuesto_cliente),
    KEY idx_repuesto_orden (id_orden_serv),
    KEY idx_repuesto_usuario (id_usuario),
    CONSTRAINT chk_repuesto_cantidad CHECK (cantidad > 0),
    CONSTRAINT fk_repuesto_orden
        FOREIGN KEY (id_orden_serv) REFERENCES orden_servicio (id_orden_serv),
    CONSTRAINT fk_repuesto_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================================
-- 7. REGLAS DE NEGOCIO PARA ASIGNACIONES DE TECNICOS
-- ============================================================================

DELIMITER $$

CREATE TRIGGER trg_validar_tecnico_insert
BEFORE INSERT ON servicio_tecnico
FOR EACH ROW
BEGIN
    DECLARE v_usuario_valido INT DEFAULT 0;

    SELECT COUNT(*)
      INTO v_usuario_valido
      FROM usuarios u
      INNER JOIN rol r ON r.id_rol = u.id_rol
     WHERE u.id_usuario = NEW.id_usuario
       AND u.estado = 'ACTIVO'
       AND r.nombre_rol = 'Técnico';

    IF v_usuario_valido = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La asignacion requiere un usuario activo con rol Tecnico';
    END IF;
END$$

CREATE TRIGGER trg_validar_tecnico_update
BEFORE UPDATE ON servicio_tecnico
FOR EACH ROW
BEGIN
    DECLARE v_usuario_valido INT DEFAULT 0;

    SELECT COUNT(*)
      INTO v_usuario_valido
      FROM usuarios u
      INNER JOIN rol r ON r.id_rol = u.id_rol
     WHERE u.id_usuario = NEW.id_usuario
       AND u.estado = 'ACTIVO'
       AND r.nombre_rol = 'Técnico';

    IF v_usuario_valido = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La asignacion requiere un usuario activo con rol Tecnico';
    END IF;
END$$

CREATE TRIGGER trg_proteger_tecnico_activo_update
BEFORE UPDATE ON usuarios
FOR EACH ROW
BEGIN
    DECLARE v_asignaciones_activas INT DEFAULT 0;
    DECLARE v_es_tecnico INT DEFAULT 0;

    SELECT COUNT(*)
      INTO v_asignaciones_activas
      FROM servicio_tecnico
     WHERE id_usuario = OLD.id_usuario
       AND estado_asignacion = 'ACTIVA';

    SELECT COUNT(*)
      INTO v_es_tecnico
      FROM rol
     WHERE id_rol = NEW.id_rol
       AND nombre_rol = 'Técnico';

    IF v_asignaciones_activas > 0
       AND (NEW.estado <> 'ACTIVO' OR v_es_tecnico = 0) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'No se puede desactivar ni cambiar el rol de un tecnico con asignaciones activas';
    END IF;
END$$

DELIMITER ;

-- ============================================================================
-- 8. COMPROBACION RAPIDA DE INSTALACION
-- ============================================================================

SHOW TABLES;

SELECT id_rol, nombre_rol FROM rol ORDER BY id_rol;
SELECT id_estado, estado FROM estado_servicio ORDER BY id_estado;
SELECT id_configuracion, tarifa_hora, fecha_actualizacion FROM configuracion_taller;
SELECT id_servicio, nombre, horas_estandar, activo FROM servicio ORDER BY id_servicio;
SELECT id_orden_serv, cotizacion_requerida FROM orden_servicio ORDER BY id_orden_serv;
SELECT id_cotizacion, id_orden_serv, numero_version, tipo, estado
FROM cotizacion ORDER BY id_cotizacion;

-- El administrador inicial sera generado por el backend al iniciar el servidor.
-- ============================================================================
