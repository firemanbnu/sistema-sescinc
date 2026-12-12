// Substitui o banco do artefato: um documento por caminho (chave), como db.get/set.
//   GET  /api/docs?path=sesc/inicio-plantao/2026-12-12_Delta   -> documento
//   GET  /api/docs?prefix=sesc/escalas                         -> lista de documentos
//   PUT  /api/docs  { path, data, version? }                   -> grava (version evita sobrescrever)
const { db, exigeSessao } = require('./_lib');

module.exports = async (req, res) => {
  if (!exigeSessao(req)) return res.status(401).json({ erro: 'Não autenticado' });

  if (req.method === 'GET') {
    const { path, prefix } = req.query || {};
    if (path) {
      const r = await db().query('select path, data, version, updated_at from sesc_docs where path = $1', [path]);
      if (!r.rows[0]) return res.status(404).json({ erro: 'Não encontrado' });
      return res.status(200).json(r.rows[0]);
    }
    if (prefix) {
      const r = await db().query('select path, data, version, updated_at from sesc_docs where path like $1 order by path', [prefix + '%']);
      return res.status(200).json(r.rows);
    }
    return res.status(400).json({ erro: 'Informe path ou prefix.' });
  }

  if (req.method === 'PUT') {
    const { path, data, version } = req.body || {};
    if (!path || data === undefined) return res.status(400).json({ erro: 'Informe path e data.' });
    if (version === undefined || version === null) {
      const r = await db().query(
        `insert into sesc_docs (path, data) values ($1, $2)
         on conflict (path) do update set data = excluded.data, version = sesc_docs.version + 1, updated_at = now()
         returning path, version`, [path, JSON.stringify(data)]);
      return res.status(200).json(r.rows[0]);
    }
    const r = await db().query(
      `update sesc_docs set data = $2, version = version + 1, updated_at = now()
       where path = $1 and version = $3 returning path, version`, [path, JSON.stringify(data), version]);
    if (!r.rows[0]) return res.status(409).json({ erro: 'Versão desatualizada. Leia de novo e tente outra vez.' });
    return res.status(200).json(r.rows[0]);
  }

  return res.status(405).json({ erro: 'Método não permitido' });
};
