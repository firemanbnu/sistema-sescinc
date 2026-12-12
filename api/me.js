// GET /api/me  diz quem está logado, ou 401
const { db, exigeSessao } = require('./_lib');

module.exports = async (req, res) => {
  const usuario = exigeSessao(req);
  if (!usuario) return res.status(401).json({ erro: 'Não autenticado' });
  const r = await db().query('select username, nome, papel from sesc_usuarios where username = $1', [usuario]);
  if (!r.rows[0]) return res.status(401).json({ erro: 'Não autenticado' });
  return res.status(200).json(r.rows[0]);
};
