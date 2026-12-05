
const { buscarPorId } = require('../repositories/usuarioRepository');

// ==================================================
// VERIFICAR AUTENTICACIÓN
// ==================================================

const requiereAutenticacion = async (req, res, next) => {
    try {
        if (!req.session || !req.session.usuario) {
            return res.status(401).json({
                mensaje: 'Debe iniciar sesión'
            });
        }

        const idUsuario = req.session.usuario.id_usuario;
        const usuario = await buscarPorId(idUsuario);

        if (!usuario || !usuario.activo) {
            return req.session.destroy((error) => {
                if (error) {
                    console.error(
                        'Error al destruir la sesión:',
                        error.message
                    );

                    return res.status(500).json({
                        mensaje: 'Error al finalizar la sesión'
                    });
                }

                res.clearCookie('connect.sid', {
                    httpOnly: true,
                    secure: false,
                    sameSite: 'lax',
                    path: '/'
                });

                return res.status(401).json({
                    mensaje: 'La cuenta está desactivada o no existe'
                });
            });
        }

        req.session.usuario.rol = usuario.rol;

        next();

    } catch (error) {
        console.error(
            'Error al verificar la autenticación:',
            error.message
        );

        return res.status(500).json({
            mensaje: 'Error al verificar la sesión'
        });
    }
};

// ==================================================
// VERIFICAR ROLES AUTORIZADOS
// Se utiliza después de requiereAutenticacion.
// ==================================================

const requiereRoles = (...rolesPermitidos) => {

    return (req, res, next) => {

        const usuario = req.session?.usuario;

        if (!usuario) {
            return res.status(401).json({
                mensaje: 'Debe iniciar sesión'
            });
        }

        if (!rolesPermitidos.includes(usuario.rol)) {
            return res.status(403).json({
                mensaje: 'No tiene permisos para realizar esta operación'
            });
        }

        next();
    };
};

// ==================================================
// VERIFICAR ADMINISTRADOR
// ==================================================

const requiereAdministrador = [
    requiereAutenticacion,
    requiereRoles('Administrador')
];

// ==================================================
// EXPORTAR FUNCIONES
// ==================================================

module.exports = {
    requiereAutenticacion,
    requiereRoles,
    requiereAdministrador
};
