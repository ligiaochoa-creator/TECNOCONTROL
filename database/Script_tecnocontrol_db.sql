/* versión: 1.0

/* CREACIÓN DE LA BASE DE DATOS UTILIZANDO MySQL Versión 8.0.46 
CREATE DATABASE tecnocontrol_db; */

/* SE CREA LA TABLA Cliente */
CREATE TABLE Cliente(
	id_cliente INT AUTO_INCREMENT PRIMARY KEY,
	documento INT NOT NULL,
	nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,	
	telefono VARCHAR(30),
	correo VARCHAR(100)
);

/* SE CREA LA TABLA Vehiculo */
CREATE TABLE Vehiculo(
	id_vehiculo INT AUTO_INCREMENT PRIMARY KEY,	
   	placa VARCHAR(20) NOT NULL,
	marca VARCHAR(20) NOT NULL,
	linea VARCHAR(50) NOT NULL,
	modelo INT NOT NULL				-- Es el mismo año de fabricación
);

/* SE CREA LA TABLA Rol*/
CREATE TABLE Rol(
	id_rol INT AUTO_INCREMENT PRIMARY KEY,
	nombre_rol VARCHAR(50) NOT NULL,
	descripcion TEXT
);

/* SE CREA LA TABLA Usuarios */
CREATE TABLE Usuarios(
	id_usuario INT AUTO_INCREMENT PRIMARY KEY,
	id_rol INT NOT NULL,	
	nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,	
    correo VARCHAR(100),
	password_hash VARCHAR(255) NOT NULL,
	estado ENUM('ACTIVO','INACTIVO') DEFAULT 'ACTIVO', 			-- Tipo: ACTIVO(1), INACTIVO(2)
	FOREIGN KEY (id_rol) REFERENCES rol (id_rol)
);

/* SE CREA LA TABLA Estado_Servicio */
CREATE TABLE Estado_Servicio(
	id_estado INT AUTO_INCREMENT PRIMARY KEY,
	estado ENUM('REGISTRADO', 'SIN REVISAR', 'EN_DIAGNOSTICO', 'EN_REPARACION', 
	'PENDIENTE_DE_REPUESTOS', 'TERMINADO', 'ENTREGADO', 'ANULADO') DEFAULT 'REGISTRADO'			
);

/* SE CREA LA TABLA tabla Orden_Servicio */
CREATE TABLE Orden_Servicio(
	id_orden_serv INT AUTO_INCREMENT PRIMARY KEY,
	id_cliente INT NOT NULL,
	id_vehiculo INT NOT NULL,
	id_estado INT NOT NULL,		
	fecha_ingreso DATE NOT NULL,
	diagnostico TEXT NOT NULL,
	trabajo_realizado TEXT NOT NULL,
	repuestos_aportados TEXT not null,
	precio_mano_obra DECIMAL(12,2) NOT NULL DEFAULT 0,
	fecha_anulacion DATE NULL,
	motivo_anulacion TEXT NULL,	
    observaciones varchar(500),
	FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
	FOREIGN KEY (id_vehiculo) REFERENCES vehiculo (id_vehiculo),
	FOREIGN KEY (id_estado) REFERENCES estado_servicio (id_estado)
);

/*SE CREA LA TABLA servicio_tecnico */
CREATE TABLE Servicio_Tecnico(
	id_servicio_tecnico INT AUTO_INCREMENT PRIMARY KEY,
	id_usuario INT NOT NULL,
	id_orden_serv INT NOT NULL, 
	fecha_asignacion DATE NOT NULL,
	fecha_finalizacion DATE NULL,
	actividad_realizada TEXT NOT NULL,
	estado_asignacion ENUM('ACTIVA', 'FINALIZADA', 'CANCELADA') DEFAULT 'ACTIVA',		
	FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario),
	FOREIGN KEY (id_orden_serv) REFERENCES orden_servicio (id_orden_serv)	
);















