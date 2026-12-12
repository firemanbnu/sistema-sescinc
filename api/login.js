// POST /api/login  { usuario, senha, primeiroAcesso? }
// Se o usuário ainda não tem senha (primeiro acesso), a senha enviada é definida agora.
const { db, gerarHash, confereSenha, assinar, cookieSessao } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });
  const { usuario, senha } = req.body || {};
  if (!usuario || !senha) return res.status(400).json({ erro: 'Informe usuário e senha.' });

  const nome = String(usuario).trim().toLowerCase();
  const r = await db().query('select username, nome, papel, senha_hash from sesc_usuarios where username = $1', [nome]);
  const u = r.rows[0];
  if (!u) return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });

  if (!u.senha_hash) {
    if (String(senha).length < 8) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' });
    await db().query('update sesc_usuarios set senha_hash = $2 where username = $1', [nome, gerarHash(senha)]);
  } else if (!confereSenha(senha, u.senha_hash)) {
    return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
  }

  res.setHeader('Set-Cookie', cookieSessao(assinar(nome)));
  return res.status(200).json({ usuario: nome, nome: u.nome, papel: u.papel });
};
