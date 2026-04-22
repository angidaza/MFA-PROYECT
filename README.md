# 🔐 Proyecto MFA - Autenticación Multifactor en la Nube

## 📌 Descripción
Sistema de autenticación multifactor (MFA) para infraestructura en la nube. 
Permite a los usuarios iniciar sesión con usuario/contraseña + un código 
dinámico de Google Authenticator.

## 🚀 Características
- ✅ Login con usuario y contraseña
- 📱 Autenticación en dos pasos (TOTP)
- 👥 Registro de múltiples usuarios
- 💾 Persistencia de datos con JSON
- 🎨 Interfaz moderna y responsiva
- 📊 Logs de intentos de acceso

## 🛠️ Tecnologías usadas
- **Node.js** - Entorno de ejecución
- **Express** - Servidor web
- **Speakeasy** - Generación de códigos TOTP
- **QRCode** - Generación de códigos QR
- **JSON** - Almacenamiento de usuarios

## 📦 Instalación y ejecución

### Requisitos previos
- Tener Node.js instalado (versión 18 o superior)
- Descargar Google Authenticator en tu celular

### Pasos para ejecutar

1. **Abrir la terminal en la carpeta del proyecto**

2. **Instalar dependencias**
   ```bash
   npm install