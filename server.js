//jjch
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const session = require('express-session');

const app = express();
//JJCH-

const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const multer = require('multer');
const dayjs = require('dayjs');
const ejsLayouts = require('express-ejs-layouts');


app.use(session({
  secret: 'clave-super-secreta',
  resave: false,
  saveUninitialized: false
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());


// Views y estáticos
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(ejsLayouts);
app.set('layout', 'layout');
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
//jjch
//jjch


// Subida de archivos (fotografía estudiantes)
const storage = multer.memoryStorage();
const upload = multer({ storage });

// DB SQLite
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dbPath = path.join(dataDir, 'app.db');
const db = new sqlite3.Database('./data/app.db')
;

// Inicialización de esquema
db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');

  // Estudiantes
  db.run(`CREATE TABLE IF NOT EXISTS estudiantes (
    NIE INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    seccion TEXT NOT NULL,
    fotografia BLOB DEFAULT NULL,
    responsable TEXT DEFAULT NULL,
    telefonoresponsable TEXT DEFAULT NULL,
    orientador TEXT DEFAULT NULL
  )`);

  // Agregar columna rol si no existe JJCH
db.run(`ALTER TABLE usuarios ADD COLUMN rol TEXT NOT NULL DEFAULT 'admin'`, (err) => {
  if (err && !err.message.includes('duplicate column')) {
    console.error('Error alterando tabla usuarios:', err.message);
  }
});

  // Docentes
  db.run(`CREATE TABLE IF NOT EXISTS docentes (
    id_docente INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL
  )`);

  // Deméritos
  db.run(`CREATE TABLE IF NOT EXISTS demeritos (
    id_demerito INTEGER PRIMARY KEY AUTOINCREMENT,
    NIE INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    seccion TEXT NOT NULL DEFAULT 'A',
    id_docente INTEGER NOT NULL,
    detalles TEXT NOT NULL,
    FOREIGN KEY (NIE) REFERENCES estudiantes(NIE) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (id_docente) REFERENCES docentes(id_docente) ON DELETE CASCADE ON UPDATE CASCADE
  )`);

  // Faltas
  db.run(`CREATE TABLE IF NOT EXISTS faltas (
    id_falta INTEGER PRIMARY KEY AUTOINCREMENT,
    NIE INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    hora_entrada TEXT DEFAULT NULL,
    falta TEXT NOT NULL,
    observacion TEXT DEFAULT NULL,
    FOREIGN KEY (NIE) REFERENCES estudiantes(NIE) ON DELETE CASCADE ON UPDATE CASCADE
  )`);

  // Méritos
  db.run(`CREATE TABLE IF NOT EXISTS meritos (
    id_merito INTEGER PRIMARY KEY AUTOINCREMENT,
    NIE INTEGER,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    seccion TEXT NOT NULL,
    id_docente INTEGER NOT NULL,
    detalles TEXT NOT NULL,
    FOREIGN KEY (NIE) REFERENCES estudiantes(NIE),
    FOREIGN KEY (id_docente) REFERENCES docentes(id_docente)
  )`);

  // Reconocimientos
  db.run(`CREATE TABLE IF NOT EXISTS reconocimientos (
    id_reconocimiento INTEGER PRIMARY KEY AUTOINCREMENT,
    NIE INTEGER,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    seccion TEXT NOT NULL,
    id_docente INTEGER NOT NULL,
    detalles TEXT NOT NULL
  )`);

  // Redenciones
  db.run(`CREATE TABLE IF NOT EXISTS redenciones (
    id_redencion INTEGER PRIMARY KEY AUTOINCREMENT,
    NIE INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    seccion TEXT NOT NULL,
    id_docente INTEGER NOT NULL,
    detalles TEXT NOT NULL,
    FOREIGN KEY (NIE) REFERENCES estudiantes(NIE) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (id_docente) REFERENCES docentes(id_docente) ON DELETE CASCADE ON UPDATE CASCADE
  )`);

  // Usuarios (no implementamos auth en esta versión)
  db.run(`CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario TEXT NOT NULL UNIQUE,
    clave TEXT NOT NULL
  )`);
});

// Middleware para formato de fecha en vistas
app.locals.formatDate = (isoDate) => {
  return isoDate ? dayjs(isoDate).format('YYYY-MM-DD') : '';
};
app.locals.formatTime = (isoTime) => {
  return isoTime || '';
};
//jjch
app.use((req, res, next) => {
  res.locals.user = req.session.user;
  next();
});
//jjch
//JJCH
// 🔐 Verifica si hay sesión
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

// 🔐 Solo administrador
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.rol !== 'admin') {
    return res.status(403).send('Acceso denegado');
  }
  next();
}

// 🔐 Solo Superadministrador
function requireSuperAdmin(req, res, next) {
  if (!req.session.user || req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso solo para superadministrador');
  }
  next();
}

//JJCH

// Rutas
//jjch
// ===== LOGIN =====
app.post('/login', (req, res) => {
  const { usuario, clave } = req.body;

  db.get(
    'SELECT * FROM usuarios WHERE usuario = ?',
    [usuario],
    (err, user) => {
      if (err) return res.status(500).send('Error del sistema');

      if (!user) {
        return res.render('login', { error: 'Usuario no existe' });
      }

      bcrypt.compare(clave, user.clave, (err, ok) => {
        if (!ok) {
          return res.render('login', { error: 'Contraseña incorrecta' });
        }

        // 🔑 AQUÍ SE CREA LA SESIÓN
        req.session.user = {
          id: user.id,
          usuario: user.usuario,
          rol: user.rol
        };

        res.redirect('/');
      });
    }
  );
});


// ===== LISTAS USUARIOS ===== 👈 AQUÍ VA
app.get('/usuarios', (req, res) => {
  if (
    !req.session.user ||
    !['admin', 'superadmin'].includes(req.session.user.rol)
  ) {
    return res.redirect('/');
  }

  db.all(
    `SELECT id, usuario, rol 
     FROM usuarios 
     WHERE usuario != 'admin'`,
    [],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.send('Error al obtener usuarios');
      }

      res.render('usuarios_index', {
        usuarios: rows,
        user: req.session.user
      });
    }
  );
});

// PROTEGER RUTA /USUARIOS DE ADMIN
app.get('/usuarios/nuevo', requireLogin, (req, res) => {

  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso denegado');
  }

  db.all('SELECT id_docente, nombre FROM docentes ORDER BY nombre ASC', (err, docentes) => {

    if (err) {
      return res.send('Error cargando docentes');
    }

    res.render('usuarios_new', {
      user: req.session.user,
      error: null,
      docentes
    });

  });

});

// FORMULARIO NUEVO USUARIO
app.get('/usuarios/nuevo', requireLogin, (req, res) => {
  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso denegado');
  }

  res.render('usuarios_new', {
    user: req.session.user,
    error: null
  });
});

// 👉 PASO 2 VA AQUÍ 👇👇👇

// GUARDAR NUEVO USUARIO
app.post('/usuarios/nuevo', requireLogin, async (req, res) => {

  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso denegado');
  }

  const { usuario, clave, rol, id_docente } = req.body;

  if (!usuario || !clave || !rol) {
    return res.render('usuarios_new', {
      error: 'Todos los campos son obligatorios',
      user: req.session.user,
      docentes: []
    });
  }

  const hash = await bcrypt.hash(clave, 10);

  db.run(
    'INSERT INTO usuarios (usuario, clave, rol, id_docente) VALUES (?, ?, ?, ?)',
    [usuario, hash, rol, id_docente || null],
    (err) => {
      if (err) {
        return res.render('usuarios_new', {
          error: 'Usuario ya existe',
          user: req.session.user,
          docentes: []
        });
      }

      res.redirect('/usuarios');
    }
  );
});


// ===== RUTA PARA ELIMINAR USUARIO ===== 👈 AQUÍ VA
app.post('/usuarios/eliminar/:id', requireLogin, (req, res) => {

  if (!req.session.user || req.session.user.rol !== 'superadmin') {
    return res.send("No autorizado");
  }

  const id = req.params.id;

  db.serialize(() => {

    db.run('DELETE FROM auditoria_usuarios WHERE id_usuario = ?', [id], function(err){

      if (err) {
        console.log("Error borrando auditoría:", err);
        return res.send("Error eliminando auditoría");
      }

      db.run('DELETE FROM usuarios WHERE id = ?', [id], function(err){

        if (err) {
          console.log("Error eliminando usuario:", err);
          return res.send("Error eliminando usuario");
        }

        console.log("Usuario eliminado correctamente:", id);
        res.redirect('/usuarios');

      });

    });

  });

});


// ===== USUARIOS ===== 👈 AQUÍ VA
app.get('/usuarios/nuevo', requireAdmin, (req, res) => {
  res.render('usuarios_new');
});

app.post('/usuarios/nuevo', requireAdmin, async (req, res) => {
  const { usuario, clave, rol } = req.body;

  if (!rol) {
    return res.render('usuarios_new', {
      error: 'Debe seleccionar un rol'
    });
  }

  const hash = await bcrypt.hash(clave, 10);

  db.run(
    'INSERT INTO usuarios (usuario, clave, rol) VALUES (?, ?, ?)',
    [usuario, hash, rol],
    err => {
      if (err) {
        console.error(err);
        return res.render('usuarios_new', {
          error: 'Error creando usuario (¿usuario duplicado?)'
        });
      }
      res.redirect('/');
    }
  );
});

// FORMULARIO EDITAR USUARIO (solo superadmin)
app.get('/usuarios/:id/editar', requireLogin, (req, res) => {
  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso denegado');
  }

  const { id } = req.params;

  db.get(
    'SELECT id, usuario, rol FROM usuarios WHERE id = ?',
    [id],
    (err, row) => {
      if (err || !row) {
        return res.redirect('/usuarios');
      }

      res.render('usuarios_edit', {
        usuario: row,
        user: req.session.user,
        error: null
      });
    }
  );
});

// GUARDAR EDICIÓN USUARIO (solo superadmin)
app.post('/usuarios/:id/editar', requireLogin, async (req, res) => {
  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('Acceso denegado');
  }

  const { id } = req.params;
  const { usuario, rol, clave } = req.body;

  // Evitar que superadmin se edite a sí mismo (opcional pero recomendado)
  if (parseInt(id) === req.session.user.id) {
    return res.redirect('/usuarios');
  }

  try {
    if (clave && clave.trim() !== '') {
      const hash = await bcrypt.hash(clave, 10);

      db.run(
        'UPDATE usuarios SET usuario = ?, rol = ?, clave = ? WHERE id = ?',
        [usuario, rol, hash, id],
        () => res.redirect('/usuarios')
      );
    } else {
      db.run(
        'UPDATE usuarios SET usuario = ?, rol = ? WHERE id = ?',
        [usuario, rol, id],
        () => res.redirect('/usuarios')
      );
    }
  } catch {
    res.send('Error al actualizar usuario');
  }
});


// ===== INICIO =====
//JJCH
//aqui quite

app.get('/', requireLogin, (req, res) => {
  res.render('index', { title: 'Sistema de inasistencias y llegadas tardías' });
});
//JJCH

app.get('/login', (req, res) => {
  res.render('login', { error: null });
});


// Estudiantes
app.get('/estudiantes', requireLogin, (req, res) => {
  const { seccion } = req.query;

  let sql = 'SELECT NIE, nombre, seccion FROM estudiantes';
  const params = [];

  if (seccion) {
    sql += ' WHERE seccion = ?';
    params.push(seccion);
  }

  sql += ' ORDER BY seccion ASC, nombre ASC';

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).send('Error cargando estudiantes');

    res.render('estudiantes_list', {
      estudiantes: rows,
      seccion, // 🔑 AQUÍ SE ENVÍA A EJS
      user: req.session.user
    });
  });
});

app.get('/dashboard', (req, res) => {

  const faltasPorTipo = `
    SELECT falta, COUNT(*) AS total
    FROM faltas
    GROUP BY falta
  `;

  const faltasPorSeccion = `
    SELECT e.seccion, COUNT(f.id_falta) AS total
    FROM faltas f
    JOIN estudiantes e ON f.NIE = e.NIE
    WHERE f.falta != 'Presente'
    GROUP BY e.seccion
  `;

  const faltasPorMes = `
    SELECT strftime('%Y-%m', fecha) AS mes, COUNT(*) AS total
    FROM faltas
    GROUP BY mes
    ORDER BY mes
  `;

  db.all(faltasPorTipo, [], (err, porTipo) => {
    db.all(faltasPorSeccion, [], (err2, porSeccion) => {
      db.all(faltasPorMes, [], (err3, porMes) => {
        res.render('dashboard', {
          porTipo,
          porSeccion,
          porMes
        });
      });
    });
  });
});

app.get('/dashboard', (req, res) => {

  const faltasPorTipo = `
    SELECT falta, COUNT(*) AS total
    FROM faltas
    GROUP BY falta
  `;

  const faltasPorSeccion = `
    SELECT e.seccion, COUNT(f.id_falta) AS total
    FROM faltas f
    JOIN estudiantes e ON f.NIE = e.NIE
    WHERE f.falta != 'Presente'
    GROUP BY e.seccion
  `;

  const faltasPorMes = `
    SELECT strftime('%Y-%m', fecha) AS mes, COUNT(*) AS total
    FROM faltas
    GROUP BY mes
    ORDER BY mes
  `;

  db.all(faltasPorTipo, [], (err, porTipo) => {
    db.all(faltasPorSeccion, [], (err2, porSeccion) => {
      db.all(faltasPorMes, [], (err3, porMes) => {
        res.render('dashboard', {
          porTipo,
          porSeccion,
          porMes
        });
      });
    });
  });
});

/*app.get('/estudiantes', requireLogin, (req, res) => {
  db.all(
    'SELECT NIE, nombre, seccion FROM estudiantes ORDER BY seccion ASC, nombre ASC',
    (err, rows) => {
      if (err) return res.status(500).send('Error cargando estudiantes');

      res.render('estudiantes_list', {
        estudiantes: rows,
        user: req.session.user
      });
    }
  );
});
*/

// Docente no tiene permiso para agregar estudiante (formulario) JJCH
app.get('/estudiantes/nuevo', requireLogin, (req, res) => {

  // bloquear acceso a docentes
  if (req.session.user.rol === 'docente') {
    return res.send("No tiene permisos para crear estudiantes");
  }

  res.render('estudiantes_new');

});


app.post('/estudiantes', requireLogin, upload.single('fotografia'), (req, res) => {

  // bloquear acceso a docentes
  if (req.session.user.rol === 'docente') {
    return res.send("No tiene permisos para crear estudiantes");
  }

  const { NIE, nombre, seccion, responsable, telefonoresponsable, orientador } = req.body;
  const fotografia = req.file ? req.file.buffer : null;

  const stmt = db.prepare(`
    INSERT INTO estudiantes 
    (NIE, nombre, seccion, fotografia, responsable, telefonoresponsable, orientador)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    NIE,
    nombre,
    seccion,
    fotografia,
    responsable,
    telefonoresponsable,
    orientador,
    (err) => {

      if (err) {
        return res.status(500).send('Error guardando estudiante: ' + err.message);
      }

      res.redirect('/estudiantes');

    }
  );

});

// Editar estudiante (formulario) JJCH
app.get('/estudiantes/:nie/editar', requireLogin, (req, res) => {
  const nie = req.params.nie;

  (
    'SELECT * FROM estudiantes WHERE NIE = ?',
    [nie],
    (err, estudiante) => {
      if (err) return res.status(500).send('Error cargando estudiante');
      if (!estudiante) return res.status(404).send('Estudiante no encontrado');

      res.render('estudiantes_edit', { estudiante });
    }
  );
});

// Editar estudiante (formulario) JJCH
app.get('/estudiantes/:nie/editar', requireLogin, (req, res) => {
  const nie = req.params.nie;

  (
    'SELECT * FROM estudiantes WHERE NIE = ?',
    [nie],
    (err, estudiante) => {
      if (err) return res.status(500).send('Error cargando estudiante');
      if (!estudiante) return res.status(404).send('Estudiante no encontrado');

      res.render('estudiantes_edit', { estudiante });
    }
  );
});

// Guardar edición de estudiante JJCH
app.post('/estudiantes/:nie/editar', requireLogin, (req, res) => {
  const nie = req.params.nie;
  let { nombre, seccion, responsable, telefonoresponsable, orientador } = req.body;

  // 🔒 Normalización para evitar NULL
  nombre = (nombre || '').trim();

  if (!nombre) {
    return res.status(400).send('El nombre es obligatorio');
  }

  db.run(
    `UPDATE estudiantes
     SET nombre = ?,
         seccion = ?,
         responsable = ?,
         telefonoresponsable = ?,
         orientador = ?
     WHERE NIE = ?`,
    [
      nombre,
      seccion || 'A',
      responsable || null,
      telefonoresponsable || null,
      orientador || null,
      nie
    ],
    (err) => {
      if (err) {
        return res.status(500).send('Error actualizando estudiante: ' + err.message);
      }
      res.redirect('/estudiantes');
    }
  );
});

// Importación masiva de estudiantes
app.get('/estudiantes/importar', requireLogin,(req, res) => {
  res.render('estudiantes_import');
});

app.post('/estudiantes/importar', upload.single('archivo'), (req, res) => {
  if (!req.file) {
    return res.status(400).send('Debe subir un archivo .txt o .csv');
  }
  const text = req.file.buffer.toString('utf8');
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) {
    return res.status(400).send('El archivo está vacío');
  }

  const first = lines[0];
  const delim = first.includes(';') ? ';' : ',';
  const hasHeader = /nie|nombre|seccion|responsable|telefono|orientador/i.test(first);
  const rows = hasHeader ? lines.slice(1) : lines;

  const stmt = db.prepare(`INSERT INTO estudiantes (NIE, nombre, seccion, fotografia, responsable, telefonoresponsable, orientador)
                           VALUES (?, ?, ?, NULL, ?, ?, ?)
                           ON CONFLICT(NIE) DO UPDATE SET
                             nombre = excluded.nombre,
                             seccion = excluded.seccion,
                             responsable = excluded.responsable,
                             telefonoresponsable = excluded.telefonoresponsable,
                             orientador = excluded.orientador`);
  let successCount = 0;
  const errors = [];

  const parseRow = (line) => {
    const parts = line.split(delim).map(p => p.trim());
    // Asumimos orden: NIE, nombre, seccion, responsable, telefonoresponsable, orientador
    const NIE = parts[0];
    const nombre = parts[1];
    const seccion = parts[2] || 'A';
    const responsable = parts[3] || null;
    const telefonoresponsable = parts[4] || null;
    const orientador = parts[5] || null;
    return { NIE, nombre, seccion, responsable, telefonoresponsable, orientador };
  };

  const next = (i) => {
    if (i >= rows.length) {
      stmt.finalize(() => {
        res.render('estudiantes_import_result', {
          successCount,
          errorCount: errors.length,
          errors
        });
      });
      return;
    }
    const line = rows[i];
    const data = parseRow(line);
    if (!data.NIE || !data.nombre) {
      errors.push({ line: i + 1 + (hasHeader ? 1 : 0), message: 'Faltan NIE o nombre' });
      return next(i + 1);
    }
    stmt.run(data.NIE, data.nombre, data.seccion, data.responsable, data.telefonoresponsable, data.orientador, (err) => {
      if (err) {
        errors.push({ line: i + 1 + (hasHeader ? 1 : 0), message: err.message });
      } else {
        successCount++;
      }
      next(i + 1);
    });
  };
  next(0);
});

// Confirmación de eliminación
app.get('/estudiantes/:nie/eliminar', requireLogin,(req, res) => {
  const nie = req.params.nie;
  const countsQuery = `SELECT
    (SELECT COUNT(*) FROM demeritos WHERE NIE = ?) AS demeritos,
    (SELECT COUNT(*) FROM faltas WHERE NIE = ?) AS faltas,
    (SELECT COUNT(*) FROM meritos WHERE NIE = ?) AS meritos,
    (SELECT COUNT(*) FROM reconocimientos WHERE NIE = ?) AS reconocimientos,
    (SELECT COUNT(*) FROM redenciones WHERE NIE = ?) AS redenciones`;
  (countsQuery, [nie, nie, nie, nie, nie], (err, counts) => {
    if (err) return res.status(500).send('Error consultando dependencias');
    ('SELECT NIE, nombre, seccion FROM estudiantes WHERE NIE = ?', [nie], (err2, est) => {
      if (err2) return res.status(500).send('Error cargando estudiante');
      if (!est) return res.status(404).send('Estudiante no encontrado');
      res.render('estudiantes_delete_confirm', { estudiante: est, counts });
    });
  });
});

// Eliminación transaccional
app.post('/estudiantes/:NIE/eliminar', requireLogin, (req, res) => {
  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('No tiene permisos para eliminar');
  }

  const { NIE } = req.params;

  db.run('DELETE FROM estudiantes WHERE NIE = ?', [NIE], err => {
    if (err) {
      console.error(err);
      return res.status(500).send('Error eliminando estudiante');
    }
    res.redirect('/estudiantes');
  });
});


// Docentes
app.get('/docentes', requireLogin, (req, res) => {
  db.all(`
    SELECT id_docente, nombre, tipo, seccion_orienta 
    FROM docentes 
    ORDER BY nombre ASC
  `, (err, rows) => {

    if (err) return res.status(500).send('Error cargando docentes');

    res.render('docentes_list', { 
      docentes: rows,
      user: req.session.user
    });

  });
});



app.get('/docentes/nuevo', requireLogin, (req, res) => {

  // bloquear acceso a docentes
  if (req.session.user.rol === 'docente') {
    return res.send("🔒 No tiene permisos para agregar docentes");
  }

  res.render('docentes_new');

});



app.post('/docentes', requireLogin, (req, res) => {

  // 🔒 Bloquear si es docente
  if (req.session.user.rol === 'docente') {
    return res.send("No tiene permisos");
  }

  const { nombre, tipo, seccion_orienta } = req.body;

  const stmt = db.prepare(`
    INSERT INTO docentes (nombre, tipo, seccion_orienta)
    VALUES (?, ?, ?)
  `);

  stmt.run(
    nombre,
    tipo,
    tipo === 'orientador' ? seccion_orienta : null,
    (err) => {
      if (err) {
        console.log(err);
        return res.status(500).send('Error guardando docente');
      }
      res.redirect('/docentes');
    }
  );
});

app.post('/docentes/:id/eliminar', requireLogin, (req, res) => {

    if (!req.session.user || req.session.user.rol !== 'superadmin') {
    return res.send('No tiene permisos');
  }

  const id = req.params.id;

  db.run('DELETE FROM docentes WHERE id_docente = ?', [id], function(err) {

    if (err) {
      console.log(err); // para ver el error real en consola
      return res.send('Error al eliminar docente');
    }

    res.redirect('/docentes');

  });

});

app.post('/docentes/eliminar-todos', requireLogin, (req, res) => {

  // Solo superadmin
  if (!req.session.user || req.session.user.rol !== 'superadmin') {
    return res.send('No tiene permisos');
  }

  db.run('DELETE FROM docentes', function(err) {

    if (err) {
      console.log(err);
      return res.send('Error al eliminar docentes');
    }

    res.redirect('/docentes');

  });

});

app.post('/estudiantes/:id/eliminar', requireLogin, (req, res) => {

  if (!req.session.user || req.session.user.rol !== 'superadmin') {
    return res.send('No tiene permisos');
  }

  const id = req.params.id;

  db.run('DELETE FROM estudiantes WHERE id_estudiante = ?', [id], function(err) {

    if (err) {
      console.log(err);
      return res.send('Error al eliminar estudiante');
    }

    res.redirect('/estudiantes');

  });

});

// Deméritos
app.get('/demeritos', requireLogin,(req, res) => {
  const query = `SELECT d.id_demerito, d.fecha, d.hora, d.seccion, d.detalles,
                        e.NIE as estudiante_id, e.nombre as estudiante_nombre,
                        doc.nombre as docente_nombre
                 FROM demeritos d
                 JOIN estudiantes e ON e.NIE = d.NIE
                 JOIN docentes doc ON doc.id_docente = d.id_docente
                 ORDER BY d.id_demerito DESC`;
  db.all(query, (err, rows) => {
    if (err) return res.status(500).send('Error cargando deméritos');
    res.render('demeritos_list', { demeritos: rows });
  });
});

app.get('/demeritos/nuevo', requireLogin,(req, res) => {
  db.all('SELECT NIE, nombre FROM estudiantes ORDER BY nombre ASC', (err, estudiantes) => {
    if (err) return res.status(500).send('Error cargando estudiantes');
    db.all('SELECT id_docente, nombre FROM docentes ORDER BY nombre ASC', (err2, docentes) => {
      if (err2) return res.status(500).send('Error cargando docentes');
      res.render('demeritos_new', { estudiantes, docentes });
    });
  });
});

app.post('/demeritos', (req, res) => {
  const { NIE, fecha, hora, seccion, id_docente, detalles } = req.body;
  const stmt = db.prepare(`INSERT INTO demeritos (NIE, fecha, hora, seccion, id_docente, detalles)
                           VALUES (?, ?, ?, ?, ?, ?)`);
  stmt.run(NIE, fecha, hora, seccion || 'A', id_docente, detalles, (err) => {
    if (err) return res.status(500).send('Error guardando demérito: ' + err.message);
    res.redirect('/demeritos');
  });
});

// Faltas - listado con filtro por sección
app.get('/faltas', requireLogin, (req, res) => {

  const { seccion } = req.query; // 👈 AQUÍ

  let query = `
    SELECT 
      f.id_falta,
      f.NIE,
      e.nombre AS estudiante,
      e.seccion,
      f.fecha,
      f.hora_entrada,
      f.falta,
      f.observacion,
      f.justificado_explicacion,
      u.usuario AS registrado_por
    FROM faltas f
    JOIN estudiantes e ON e.NIE = f.NIE
    LEFT JOIN usuarios u ON u.id = f.id_usuario
  `;

  const params = [];

  // 👇 FILTRO POR SECCIÓN
  if (seccion) {
    query += ' WHERE e.seccion = ?';
    params.push(seccion);
  }

  query += ' ORDER BY f.fecha DESC';

  db.all(query, params, (err, rows) => {

    if (err) {
      console.error(err);
      return res.status(500).send('Error cargando faltas');
    }

    res.render('faltas_list', {
      faltas: rows,
      seccion, // 👈 AQUÍ ESTÁ LA CLAVE
      user: req.session.user
    });

  });

});


app.get('/faltas/nuevo', requireLogin,(req, res) => {
  db.all('SELECT NIE, nombre, seccion FROM estudiantes ORDER BY nombre ASC', (err, rows) => {
    if (err) return res.status(500).send('Error cargando estudiantes');
    res.render('faltas_new', { estudiantes: rows });
  });
});

// Guardar falta (hora y sección automáticas)
app.post('/faltas', requireLogin, (req, res) => {

  const {
    NIE,
    fecha,
    hora_entrada,
    falta,
    observacion,
    justificado_explicacion
  } = req.body;

  const id_usuario = req.session.user.id; // 👈 USUARIO LOGUEADO

  if (!NIE) {
    return res.send('Debe seleccionar un estudiante válido');
  }

  db.get(
    'SELECT seccion FROM estudiantes WHERE NIE = ?',
    [NIE],
    (err, row) => {

      if (err || !row) {
        return res.status(500).send('Error obteniendo sección');
      }

      const stmt = db.prepare(`
        INSERT INTO faltas 
        (NIE, fecha, hora_entrada, falta, observacion, justificado_explicacion, id_usuario)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        NIE,
        fecha,
        hora_entrada,
        falta,
        observacion || null,
        justificado_explicacion || null,
        id_usuario,
        (err) => {
          if (err) {
            console.log(err);
            return res.status(500).send('Error guardando falta');
          }
          res.redirect('/faltas');
        }
      );

    }
  );
});


//jjch
// 🔓 Cerrar sesión
app.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).send('Error al cerrar sesión');
    }
    res.redirect('/login');
  });
});
//jjch


//jjch
app.get('/reportes/faltas-estudiante', requireLogin, (req, res) => {

  const { seccion } = req.query;

  let query = `
    SELECT 
      e.NIE,
      e.nombre,
      e.seccion,
      COUNT(f.id_falta) as total_faltas
    FROM estudiantes e
    LEFT JOIN faltas f ON f.NIE = e.NIE
  `;

  let params = [];

  if (seccion) {
    query += ` WHERE e.seccion = ? `;
    params.push(seccion);
  }

  query += `
    GROUP BY e.NIE
    HAVING total_faltas > 0
    ORDER BY total_faltas DESC
  `;

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.send('Error generando reporte');
    }

    res.render('reportes_faltas_estudiante', {
      datos: rows,
      seccion,
      user: req.session.user
    });
  });

});
//jjch

app.post('/faltas/:id/eliminar', requireLogin, (req, res) => {
  if (req.session.user.rol !== 'superadmin') {
    return res.status(403).send('No tiene permisos para eliminar');
  }

  db.run(
    'DELETE FROM faltas WHERE id_falta = ?',
    [req.params.id],
    err => {
      if (err) {
        console.error(err);
        return res.status(500).send('Error eliminando la falta');
      }
      res.redirect('/faltas');
    }
  );
});

//jjch
// ===== PARA ELIMINAR TODOS LOS REGISTROS DE UNA SOLA VEZ =====

app.post('/estudiantes/eliminar-todos', requireLogin, (req, res) => {

  if (!req.session.user || 
     (req.session.user.rol !== 'superadmin')) {
    return res.send('No tiene permisos para eliminar');
  }

  db.run("DELETE FROM estudiantes", function(err){

    if(err){
      console.log(err);
      return res.send("Error al eliminar estudiantes");
    }

    res.redirect('/estudiantes');

  });

});

//jjch
// ===== CREAR ADMIN SEGURO (EJECUTAR UNA SOLA VEZ) =====

//jjch
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor iniciado en:
  - http://localhost:${PORT}
  - http://<IP-LOCAL>:${PORT}`);
});
//jjch

app.get('/reportes/faltas-seccion', requireLogin, (req, res) => {
  const query = `
    SELECT e.seccion, COUNT(*) as total
    FROM faltas f
    JOIN estudiantes e ON e.NIE = f.NIE
    GROUP BY e.seccion
    ORDER BY e.seccion
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.send('Error generando reporte');
    }

    res.render('reportes_faltas_seccion', {
      datos: rows,
      user: req.session.user
    });
  });
});

app.get('/reportes/faltas-estudiante', requireLogin, (req, res) => {

  const query = `
    SELECT 
      e.NIE,
      e.nombre,
      e.seccion,
      COUNT(f.id_falta) as total_faltas
    FROM estudiantes e
    LEFT JOIN faltas f ON f.NIE = e.NIE
    GROUP BY e.NIE
    ORDER BY total_faltas DESC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.send('Error generando reporte');
    }

    res.render('reportes_faltas_estudiante', {
      datos: rows,
      user: req.session.user
    });
  });

});

//EXPORTAR FALTAS A EXCEL

const ExcelJS = require('exceljs');

app.get('/reportes/faltas/excel', requireLogin, (req, res) => {

  const sql = `
    SELECT 
      estudiantes.nombre,
      estudiantes.seccion,
      faltas.fecha,
      faltas.hora_entrada,
      faltas.falta,
      faltas.observacion
    FROM faltas
    INNER JOIN estudiantes 
      ON estudiantes.NIE = faltas.NIE
    ORDER BY faltas.fecha DESC
  `;

  db.all(sql, async (err, rows) => {

    if (err) {
      console.log("ERROR SQL:", err);
      return res.send("Error generando reporte");
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Reporte Faltas");

    // ===== ENCABEZADO DEL DOCUMENTO =====

    sheet.mergeCells('A1:F1');
    sheet.getCell('A1').value = "Instituto Nacional del Puerto de La Libertad";
    sheet.getCell('A1').font = { size: 16, bold: true };
    sheet.getCell('A1').alignment = { horizontal: "center" };

    sheet.mergeCells('A2:F2');
    sheet.getCell('A2').value = "Reporte de Inasistencias y Llegadas Tardías";
    sheet.getCell('A2').font = { size: 14, bold: true };
    sheet.getCell('A2').alignment = { horizontal: "center" };

    sheet.mergeCells('A3:F3');
    sheet.getCell('A3').value = "Fecha de generación: " + new Date().toLocaleDateString();
    sheet.getCell('A3').alignment = { horizontal: "center" };

    // ===== FILA VACÍA =====

    sheet.addRow([]);

    // ===== ENCABEZADOS DE TABLA =====

    sheet.addRow([
      "Nombre",
      "Sección",
      "Fecha",
      "Hora Entrada",
      "Tipo de Falta",
      "Observación"
    ]);

    // ===== ESTILO ENCABEZADO =====

    const headerRow = sheet.getRow(5);

    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFF" } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '4472C4' }
      };
      cell.alignment = { horizontal: "center" };
    });

    // ===== AGREGAR DATOS =====

    rows.forEach(r => {
      sheet.addRow([
        r.nombre,
        r.seccion,
        r.fecha,
        r.hora_entrada,
        r.falta,
        r.observacion
      ]);
    });

    // ===== AJUSTAR ANCHO DE COLUMNAS =====

    sheet.columns = [
      { width: 30 },
      { width: 10 },
      { width: 15 },
      { width: 15 },
      { width: 20 },
      { width: 40 }
    ];

    // ===== TOTAL =====

    sheet.addRow([]);
    sheet.addRow(["Total de faltas registradas:", rows.length]);

    // ===== DESCARGA =====

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.setHeader(
      "Content-Disposition",
      "attachment; filename=reporte_faltas.xlsx"
    );

    await workbook.xlsx.write(res);
    res.end();

  });

});




//EXPORTAR FALTAS A PDF

const PDFDocument = require('pdfkit');

app.get('/reportes/faltas/pdf', requireLogin, (req, res) => {

  const sql = `
    SELECT 
      estudiantes.nombre,
      estudiantes.seccion,
      faltas.fecha,
      faltas.hora_entrada,
      faltas.falta,
      faltas.observacion
    FROM faltas
    INNER JOIN estudiantes 
      ON estudiantes.NIE = faltas.NIE
    ORDER BY faltas.fecha DESC
  `;

  db.all(sql, (err, rows) => {

    if (err) {
      console.log("ERROR SQL:", err);
      return res.send("Error generando PDF");
    }

    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=reporte_faltas.pdf');

    doc.pipe(res);

    // ===== ENCABEZADO =====

    doc.fontSize(16).text("Instituto Nacional del Puerto de La Libertad", { align: 'center' });
    doc.fontSize(14).text("Reporte de Inasistencias y Llegadas Tardías", { align: 'center' });
    doc.fontSize(10).text("Fecha: " + new Date().toLocaleDateString(), { align: 'center' });

    doc.moveDown(2);

    // ===== ENCABEZADOS TABLA =====

    doc.fontSize(10).text(
      "Nombre | Sección | Fecha | Hora | Tipo de Falta | Observación",
      { underline: true }
    );

    doc.moveDown(0.5);

    // ===== DATOS =====

    rows.forEach(r => {

      doc.text(
        `${r.nombre} | ${r.seccion} | ${r.fecha} | ${r.hora_entrada || ""} | ${r.falta} | ${r.observacion || ""}`
      );

    });

    doc.moveDown(2);

    // ===== TOTAL =====

    doc.fontSize(12).text(`Total de faltas registradas: ${rows.length}`, {
      align: 'right'
    });

    doc.end();

  });

});

