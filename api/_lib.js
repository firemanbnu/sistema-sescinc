// Funções compartilhadas pelas rotas: conexão com o Neon, senha e sessão.
const { Pool } = require('pg');
const crypto = require('crypto');

let pool;
function db() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 3
    });
  }
  return pool;
}

// Senha guardada com scrypt (embutido no Node, sem dependência extra)
function gerarHash(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, sal, 64).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

function confereSenha(senha, armazenado) {
  if (!armazenado || !armazenado.startsWith('scrypt$')) return false;
  const [, sal, hash] = armazenado.split('$');
  const teste = crypto.scryptSync(senha, sal, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === teste.length && crypto.timingSafeEqual(ref, teste);
}

// Sessão assinada com HMAC: "usuario.expiracao.assinatura", válida por 12 horas
const SEGREDO = () => process.env.SESSION_SECRET || '';
const DURACAO_MS = 12 * 60 * 60 * 1000;

function assinar(usuario) {
  const exp = Date.now() + DURACAO_MS;
  const base = `${usuario}.${exp}`;
  const sig = crypto.createHmac('sha256', SEGREDO()).update(base).digest('hex');
  return `${base}.${sig}`;
}

function verificar(token) {
  if (!token || !SEGREDO()) return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  const [usuario, exp, sig] = partes;
  const esperado = crypto.createHmac('sha256', SEGREDO()).update(`${usuario}.${exp}`).digest('hex');
  if (sig.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperado))) return null;
  if (Date.now() > Number(exp)) return null;
  return usuario;
}

function lerCookie(req, nome) {
  const cab = req.headers.cookie || '';
  const achado = cab.split(';').map(s => s.trim()).find(s => s.startsWith(nome + '='));
  return achado ? decodeURIComponent(achado.slice(nome.length + 1)) : null;
}

function cookieSessao(token) {
  return `sesc_sessao=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DURACAO_MS / 1000}`;
}

function exigeSessao(req) {
  return verificar(lerCookie(req, 'sesc_sessao'));
}

module.exports = { db, gerarHash, confereSenha, assinar, verificar, lerCookie, cookieSessao, exigeSessao };
