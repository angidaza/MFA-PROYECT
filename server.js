// ============================================
// SERVIDOR MFA CON BASE DE DATOS JSON
// Los usuarios se guardan permanentemente
// ============================================

const express = require('express');
const session = require('express-session');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const fs = require('fs');  // Para leer/escribir archivos

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: 'mi-secreto-para-el-mfa',
    resave: false,
    saveUninitialized: true
}));

// ============================================
// FUNCIONES PARA MANEJAR USUARIOS
// ============================================

// Leer usuarios del archivo JSON
function getUsers() {
    try {
        const data = fs.readFileSync('users.json', 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.log("⚠️ No se pudo leer users.json, creando archivo nuevo...");
        const defaultUsers = {
            "estudiante": {
                "password": "123456",
                "mfaSecret": null,
                "mfaEnabled": false,
                "nombre": "Estudiante Demo",
                "email": "estudiante@universidad.edu"
            }
        };
        fs.writeFileSync('users.json', JSON.stringify(defaultUsers, null, 2));
        return defaultUsers;
    }
}

// Guardar usuarios en el archivo JSON
function saveUsers(users) {
    fs.writeFileSync('users.json', JSON.stringify(users, null, 2));
}

// Verificar si un usuario existe
function userExists(username) {
    const users = getUsers();
    return users[username] !== undefined;
}

// Crear un nuevo usuario
function createUser(username, password, nombre, email) {
    const users = getUsers();
    if (users[username]) {
        return false; // El usuario ya existe
    }
    users[username] = {
        password: password,
        mfaSecret: null,
        mfaEnabled: false,
        nombre: nombre,
        email: email
    };
    saveUsers(users);
    return true;
}

// ============================================
// ESTILOS CSS
// ============================================

const styles = `
<style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    body {
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        min-height: 100vh;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 20px;
    }
    
    .container {
        background: white;
        border-radius: 20px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        padding: 40px;
        max-width: 550px;
        width: 100%;
        animation: fadeIn 0.5s ease-in;
    }
    
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(-20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    
    h1 { color: #333; margin-bottom: 10px; font-size: 28px; text-align: center; }
    .subtitle { text-align: center; color: #666; margin-bottom: 30px; font-size: 14px; }
    
    .input-group { margin-bottom: 20px; }
    label { display: block; margin-bottom: 8px; color: #555; font-weight: 500; }
    
    input, select {
        width: 100%;
        padding: 12px 15px;
        border: 2px solid #e0e0e0;
        border-radius: 10px;
        font-size: 16px;
        transition: all 0.3s;
    }
    
    input:focus, select:focus {
        outline: none;
        border-color: #667eea;
        box-shadow: 0 0 0 3px rgba(102,126,234,0.1);
    }
    
    button {
        width: 100%;
        padding: 12px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        border-radius: 10px;
        font-size: 16px;
        font-weight: bold;
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.2s;
    }
    
    button:hover {
        transform: translateY(-2px);
        box-shadow: 0 5px 20px rgba(102,126,234,0.4);
    }
    
    .link { text-align: center; margin-top: 20px; }
    .link a { color: #667eea; text-decoration: none; font-size: 14px; }
    .link a:hover { text-decoration: underline; }
    
    .success-card {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        text-align: center;
        padding: 40px;
        border-radius: 20px;
    }
    .success-card h1 { color: white; }
    .success-card .icon { font-size: 80px; margin-bottom: 20px; }
    
    .error-card {
        background: #fff5f5;
        border-left: 4px solid #f56565;
        padding: 20px;
        border-radius: 10px;
        margin-bottom: 20px;
    }
    .error-card h1 { color: #f56565; font-size: 24px; }
    
    .info-box {
        background: #f0f4ff;
        padding: 15px;
        border-radius: 10px;
        margin: 20px 0;
        text-align: center;
    }
    
    .qr-container { text-align: center; margin: 20px 0; }
    .qr-container img {
        background: white;
        padding: 15px;
        border-radius: 15px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.1);
    }
    
    .secret-key {
        background: #f0f0f0;
        padding: 10px;
        border-radius: 8px;
        font-family: monospace;
        font-size: 14px;
        text-align: center;
        margin: 15px 0;
        word-break: break-all;
    }
    
    .badge {
        display: inline-block;
        background: #48bb78;
        color: white;
        padding: 5px 10px;
        border-radius: 20px;
        font-size: 12px;
        margin-left: 10px;
    }
    
    .footer {
        text-align: center;
        margin-top: 30px;
        padding-top: 20px;
        border-top: 1px solid #e0e0e0;
        font-size: 12px;
        color: #999;
    }
    
    .code-input {
        text-align: center;
        font-size: 24px;
        letter-spacing: 8px;
        font-weight: bold;
    }
    
    .user-list {
        background: #f8f9fa;
        border-radius: 10px;
        padding: 15px;
        margin-top: 20px;
    }
    .user-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px;
        border-bottom: 1px solid #e0e0e0;
    }
    .user-item:last-child { border-bottom: none; }
    .user-name { font-weight: bold; }
    .user-status { font-size: 12px; padding: 3px 8px; border-radius: 15px; }
    .status-enabled { background: #c6f6d5; color: #22543d; }
    .status-disabled { background: #fed7d7; color: #742a2a; }
    
    .nav-buttons {
        display: flex;
        gap: 10px;
        margin-bottom: 20px;
    }
    .nav-btn {
        flex: 1;
        text-align: center;
        padding: 10px;
        background: #f0f0f0;
        border-radius: 10px;
        text-decoration: none;
        color: #667eea;
        font-weight: bold;
    }
    .nav-btn:hover {
        background: #e0e0e0;
    }
</style>
`;

function renderPage(content, title = "Sistema MFA") {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title} | Proyecto MFA</title>
        ${styles}
    </head>
    <body>
        <div class="container">
            ${content}
            <div class="footer">
                🔐 Proyecto de Autenticación Multifactor | Universidad [Tu Universidad]
            </div>
        </div>
    </body>
    </html>
    `;
}

// ============================================
// RUTAS
// ============================================

// Página principal
app.get('/', (req, res) => {
    if (req.session.authenticated) {
        const users = getUsers();
        const currentUser = users[req.session.username];
        
        // Mostrar lista de usuarios (solo si es administrador o para demostración)
        let userListHtml = '';
        if (req.session.username === 'admin' || true) { // Todos pueden ver usuarios para demo
            userListHtml = `
                <div class="user-list">
                    <h3>📋 Usuarios registrados</h3>
                    ${Object.entries(users).map(([user, data]) => `
                        <div class="user-item">
                            <div>
                                <span class="user-name">${user}</span><br>
                                <small>${data.nombre || ''} | ${data.email || ''}</small>
                            </div>
                            <div>
                                <span class="user-status ${data.mfaEnabled ? 'status-enabled' : 'status-disabled'}">
                                    ${data.mfaEnabled ? '🔐 MFA Activado' : '⚠️ MFA Pendiente'}
                                </span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        const content = `
            <div class="success-card">
                <div class="icon">✅</div>
                <h1>Acceso Concedido</h1>
                <p style="margin-top: 20px;">Bienvenido, <strong>${req.session.username}</strong></p>
                <p>${currentUser?.nombre || ''} (${currentUser?.email || ''})</p>
                <div class="info-box" style="background: rgba(255,255,255,0.2); margin-top: 30px;">
                    <p>🔒 Este contenido está protegido</p>
                    <p style="font-size: 12px;">Solo visible después de verificar usuario, contraseña y código MFA</p>
                </div>
                ${userListHtml}
                <div style="margin-top: 30px; display: flex; gap: 10px; justify-content: center;">
                    <a href="/register" style="color: white; background: rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 8px; text-decoration: none;">➕ Registrar nuevo usuario</a>
                    <a href="/logout" style="color: white; background: rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 8px; text-decoration: none;">🚪 Cerrar sesión</a>
                </div>
            </div>
        `;
        res.send(renderPage(content, "Panel Seguro"));
    } 
    else {
        const content = `
            <h1>🔐 Sistema MFA</h1>
            <div class="subtitle">Autenticación Multifactor para entornos en la nube</div>
            
            <div class="nav-buttons">
                <a href="/" class="nav-btn">🔑 Iniciar sesión</a>
                <a href="/register" class="nav-btn">📝 Registrarse</a>
            </div>
            
            <form method="POST" action="/login">
                <div class="input-group">
                    <label>📧 Usuario</label>
                    <input type="text" name="username" placeholder="Ingresa tu usuario" required>
                </div>
                <div class="input-group">
                    <label>🔒 Contraseña</label>
                    <input type="password" name="password" placeholder="Ingresa tu contraseña" required>
                </div>
                <button type="submit">Iniciar sesión</button>
            </form>
            
            <div class="info-box">
                <strong>📝 Usuarios de prueba:</strong><br>
                Usuario: <code>estudiante</code> | Contraseña: <code>123456</code>
            </div>
        `;
        res.send(renderPage(content, "Iniciar Sesión"));
    }
});

// Página de registro de nuevos usuarios
app.get('/register', (req, res) => {
    const content = `
        <h1>📝 Registrar nuevo usuario</h1>
        <div class="subtitle">Crea tu cuenta para acceder al sistema</div>
        
        <form method="POST" action="/register">
            <div class="input-group">
                <label>👤 Nombre de usuario</label>
                <input type="text" name="username" placeholder="Ej: juan123" required>
            </div>
            <div class="input-group">
                <label>🔒 Contraseña</label>
                <input type="password" name="password" placeholder="Mínimo 6 caracteres" required>
            </div>
            <div class="input-group">
                <label>📛 Nombre completo</label>
                <input type="text" name="nombre" placeholder="Ej: Juan Pérez" required>
            </div>
            <div class="input-group">
                <label>📧 Correo electrónico</label>
                <input type="email" name="email" placeholder="ejemplo@universidad.edu" required>
            </div>
            <button type="submit">✅ Registrarse</button>
        </form>
        
        <div class="link">
            <a href="/">← Volver al inicio de sesión</a>
        </div>
    `;
    res.send(renderPage(content, "Registro de Usuario"));
});

// Procesar registro
app.post('/register', (req, res) => {
    const { username, password, nombre, email } = req.body;
    
    if (!username || !password) {
        const content = `
            <div class="error-card">
                <h1>❌ Error</h1>
                <p>Usuario y contraseña son obligatorios.</p>
            </div>
            <div class="link">
                <a href="/register">← Volver a intentar</a>
            </div>
        `;
        return res.send(renderPage(content, "Error de registro"));
    }
    
    if (password.length < 4) {
        const content = `
            <div class="error-card">
                <h1>❌ Contraseña muy corta</h1>
                <p>La contraseña debe tener al menos 4 caracteres.</p>
            </div>
            <div class="link">
                <a href="/register">← Volver a intentar</a>
            </div>
        `;
        return res.send(renderPage(content, "Error de registro"));
    }
    
    const success = createUser(username, password, nombre || username, email || `${username}@email.com`);
    
    if (!success) {
        const content = `
            <div class="error-card">
                <h1>❌ El usuario ya existe</h1>
                <p>El nombre de usuario "${username}" ya está registrado.</p>
            </div>
            <div class="link">
                <a href="/register">← Elegir otro nombre</a>
                <a href="/">← Ir al inicio de sesión</a>
            </div>
        `;
        res.send(renderPage(content, "Error de registro"));
    } else {
        const content = `
            <div class="success-card">
                <div class="icon">🎉</div>
                <h1>¡Registro exitoso!</h1>
                <p>Usuario <strong>${username}</strong> creado correctamente.</p>
                <div class="info-box" style="background: rgba(255,255,255,0.2); margin-top: 20px;">
                    <p>⚠️ <strong>Importante:</strong> Antes de iniciar sesión, deberás configurar el MFA</p>
                </div>
                <a href="/" style="display: inline-block; margin-top: 30px; color: white; background: rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 8px; text-decoration: none;">Ir al inicio de sesión →</a>
            </div>
        `;
        res.send(renderPage(content, "Registro Exitoso"));
    }
});

// Configurar MFA
app.get('/setup-mfa', async (req, res) => {
    // Si el usuario ya está autenticado, configurar para ese usuario
    // Si no, configurar para el usuario pendiente
    let targetUser = req.session.pendingUser || req.session.username;
    
    if (!targetUser) {
        // Si no hay sesión, mostrar error
        const content = `
            <div class="error-card">
                <h1>❌ Error</h1>
                <p>Debes iniciar sesión primero para configurar MFA.</p>
            </div>
            <div class="link">
                <a href="/">← Ir al inicio</a>
            </div>
        `;
        return res.send(renderPage(content, "Error"));
    }
    
    const secret = speakeasy.generateSecret({ 
        length: 20,
        name: `MFA-${targetUser}`
    });
    
    req.session.tempSecret = secret.base32;
    req.session.mfaUser = targetUser;
    const qrImage = await qrcode.toDataURL(secret.otpauth_url);
    
    const content = `
        <h1>📱 Configurar MFA para: ${targetUser}</h1>
        <div class="subtitle">Protege tu cuenta con doble factor de autenticación</div>
        
        <div class="info-box">
            <strong>Paso 1:</strong> Descarga Google Authenticator desde tu tienda de aplicaciones
        </div>
        
        <div class="qr-container">
            <img src="${qrImage}" alt="Código QR">
        </div>
        
        <div class="info-box">
            <strong>Paso 2:</strong> Escanea el código QR con Google Authenticator<br>
            <span style="font-size: 12px;">O ingresa manualmente esta clave:</span>
            <div class="secret-key">${secret.base32}</div>
        </div>
        
        <div class="info-box">
            <strong>Paso 3:</strong> Ingresa el código de 6 dígitos que ves en tu celular
        </div>
        
        <form method="POST" action="/verify-mfa-setup">
            <div class="input-group">
                <label>🔢 Código de verificación</label>
                <input type="text" name="code" placeholder="000000" maxlength="6" class="code-input" required>
            </div>
            <button type="submit">✅ Verificar y activar</button>
        </form>
        
        <div class="link">
            <a href="/">← Cancelar</a>
        </div>
    `;
    res.send(renderPage(content, "Configurar MFA"));
});

app.post('/verify-mfa-setup', (req, res) => {
    const verified = speakeasy.totp.verify({
        secret: req.session.tempSecret,
        encoding: 'base32',
        token: req.body.code,
        window: 1
    });
    
    const targetUser = req.session.mfaUser;
    const users = getUsers();
    
    if (verified && users[targetUser]) {
        users[targetUser].mfaSecret = req.session.tempSecret;
        users[targetUser].mfaEnabled = true;
        saveUsers(users);
        
        const content = `
            <div class="success-card">
                <div class="icon">✅</div>
                <h1>¡MFA Activado!</h1>
                <p>La autenticación multifactor para <strong>${targetUser}</strong> ha sido configurada correctamente.</p>
                <div class="info-box" style="background: rgba(255,255,255,0.2); margin-top: 20px;">
                    <p>🔐 A partir de ahora necesitarás:</p>
                    <p>• Tu contraseña <strong>Y</strong></p>
                    <p>• El código de Google Authenticator</p>
                </div>
                <a href="/" style="display: inline-block; margin-top: 30px; color: white; background: rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 8px; text-decoration: none;">Ir al inicio de sesión →</a>
            </div>
        `;
        res.send(renderPage(content, "MFA Activado"));
    } else {
        const content = `
            <div class="error-card">
                <h1>❌ Código incorrecto</h1>
                <p>El código que ingresaste no es válido.</p>
            </div>
            <div class="link">
                <a href="/setup-mfa">← Intentar de nuevo</a>
            </div>
        `;
        res.send(renderPage(content, "Error de verificación"));
    }
});

// Procesar login
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const users = getUsers();
    const user = users[username];
    
    if (!user || user.password !== password) {
        const content = `
            <div class="error-card">
                <h1>❌ Acceso denegado</h1>
                <p>Usuario o contraseña incorrectos.</p>
            </div>
            <div class="link">
                <a href="/">← Volver a intentar</a>
            </div>
        `;
        return res.send(renderPage(content, "Error de autenticación"));
    }
    
    if (!user.mfaEnabled) {
        // Guardar quién quiere configurar MFA
        req.session.pendingUser = username;
        
        const content = `
            <div class="info-box">
                <h1>⚠️ Configuración requerida</h1>
                <p>Hola <strong>${username}</strong>, debes configurar la autenticación multifactor antes de continuar.</p>
                <p style="margin-top: 10px;">Esto es obligatorio para proteger tu cuenta.</p>
            </div>
            <div class="link">
                <a href="/setup-mfa">Configurar MFA ahora →</a>
            </div>
        `;
        return res.send(renderPage(content, "Configurar MFA"));
    }
    
    req.session.pendingUser = username;
    
    const content = `
        <h1>📱 Verificación en dos pasos</h1>
        <div class="subtitle">Ingresa el código de 6 dígitos de Google Authenticator</div>
        
        <div class="info-box">
            <strong>🔐 Usuario verificado:</strong> ${username}<br>
            <span style="font-size: 12px;">Ahora necesitamos el código MFA</span>
        </div>
        
        <form method="POST" action="/verify-mfa">
            <div class="input-group">
                <label>🔢 Código MFA</label>
                <input type="text" name="code" placeholder="000000" maxlength="6" class="code-input" required autofocus>
            </div>
            <button type="submit">🔓 Verificar y acceder</button>
        </form>
        
        <div class="link">
            <a href="/">← Cancelar</a>
        </div>
    `;
    res.send(renderPage(content, "Verificación MFA"));
});

app.post('/verify-mfa', (req, res) => {
    const username = req.session.pendingUser;
    const users = getUsers();
    const user = users[username];
    
    if (!user) {
        return res.redirect('/');
    }
    
    const verified = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token: req.body.code,
        window: 1
    });
    
    const fecha = new Date().toLocaleString();
    
    if (verified) {
        req.session.authenticated = true;
        req.session.username = username;
        delete req.session.pendingUser;
        console.log(`✅ [${fecha}] ACCESO EXITOSO - Usuario: ${username}`);
        res.redirect('/');
    } else {
        console.log(`❌ [${fecha}] INTENTO FALLIDO - Usuario: ${username} - Código incorrecto`);
        
        const content = `
            <div class="error-card">
                <h1>❌ Acceso denegado</h1>
                <p>El código de verificación es incorrecto.</p>
                <div class="info-box" style="margin-top: 15px;">
                    <strong>⚠️ Este intento ha sido registrado</strong><br>
                    <span style="font-size: 12px;">Los logs de seguridad guardan todos los intentos fallidos</span>
                </div>
            </div>
            <div class="link">
                <a href="/">← Volver a intentar</a>
            </div>
        `;
        res.send(renderPage(content, "Acceso denegado"));
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    const content = `
        <div class="success-card">
            <div class="icon">🔓</div>
            <h1>Sesión cerrada</h1>
            <p>Has cerrado sesión correctamente.</p>
            <a href="/" style="display: inline-block; margin-top: 20px; color: white; background: rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 8px; text-decoration: none;">Iniciar sesión nuevamente</a>
        </div>
    `;
    res.send(renderPage(content, "Sesión cerrada"));
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════════');
    console.log('🚀 SERVIDOR MFA CON BASE DE DATOS JSON');
    console.log('═══════════════════════════════════════════════════');
    console.log(`📡 Abre tu navegador en: http://localhost:${PORT}`);
    console.log('💾 Los usuarios se guardan en users.json');
    console.log('═══════════════════════════════════════════════════');
    console.log('');
});