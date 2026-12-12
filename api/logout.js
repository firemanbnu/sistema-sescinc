// POST /api/logout  apaga o cookie de sessão
module.exports = async (req, res) => {
  res.setHeader('Set-Cookie', 'sesc_sessao=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return res.status(200).json({ ok: true });
};
