import { createClient } from 'npm:@supabase/supabase-js@2.112.3';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const roles = ['visitante', 'usuario', 'administrador'];
const tabs = ['dashboard', 'producao', 'liberacao', 'graficos', 'medicoes', 'recebimento', 'custos', 'pagamento', 'colaboradores', 'agenda', 'diarioObra', 'planoMestre', 'config'];
const tables = ['obras', 'clientes', 'colaboradores', 'centros_custo', 'itens_producao', 'lancamentos_instalacao', 'recebimentos', 'medicoes', 'medicao_itens', 'lancamentos_cc', 'pagamentos_producao', 'pagamentos_pagos', 'taxas_pagamento', 'pagamentos_historico', 'tipos_servico','google_agenda_conexoes','painel_config', 'agenda_eventos', 'custos_previsto', 'eap_tarefas', 'diario_obra'];
class RequestError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

// Limita bytes durante a leitura, inclusive quando Content-Length está ausente ou incorreto.
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const maxBytes = 32768;
  if (Number(req.headers.get('content-length') || 0) > maxBytes) throw new RequestError('Requisição muito grande', 413);
  if (!req.body) throw new RequestError('Requisição inválida');
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw new RequestError('Requisição muito grande', 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let body: unknown;
  try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw new RequestError('Requisição inválida'); }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Requisição inválida');
  return body as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  try {
    const authorization = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+$/i.test(authorization)) return reply({ error: 'Login necessário' }, 401);
    const token = authorization.replace(/^Bearer\s+/i, '');
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return reply({ error: 'Sessão inválida. Entre novamente.' }, 401);
    const actor = auth.user;
    // Pode ser publicado antes da migração, mas não administra nem cria Auth até a ativação.
    const { data: activation, error: activationError } = await admin.from('ado_audit').select('id').eq('action', 'Controle de acesso ativado').limit(1);
    if (activationError || !activation?.length) return reply({ error: 'Controle de acesso ainda não ativado. Aguarde o administrador.' }, 503);
    const body = await readBody(req);
    const { data: profile, error: profileError } = await admin.from('painel_perfis').select('id,email,perfil,ativo,abas').eq('id', actor.id).single();
    if (profileError || !profile?.ativo) return reply({ error: 'Conta sem acesso ativo' }, 403);
    const role = ['admin', 'administrador'].includes(profile.perfil) ? 'administrador' : profile.perfil;
    const isAdmin = role === 'administrador';
    if (!roles.includes(role)) return reply({ error: 'Perfil inválido' }, 403);

    async function verifyPassword(): Promise<boolean> {
      if (!actor.email || typeof body.password !== 'string' || !body.password || body.password.length > 1024) throw new RequestError('Confirme a senha da sua conta.', 403);
      const password = body.password;
      body.password = '';
      const check = createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await check.auth.signInWithPassword({ email: actor.email, password });
      if (error || data.user?.id !== actor.id) throw new RequestError('Senha incorreta. Tente novamente.', 403);
      const { error: signOutError } = await check.auth.signOut({ scope: 'local' });
      if (signOutError) throw new RequestError('Não foi possível concluir a confirmação. Tente novamente.', 503);
      return true;
    }

    if (body.action === 'reauth') { await verifyPassword(); return reply({ ok: true }); }
    if (body.action === 'delete') {
      if (role === 'visitante') return reply({ error: 'Visitantes não podem excluir' }, 403);
      if (!Array.isArray(body.ids) || body.ids.length < 1 || body.ids.length > 500 || !body.ids.every(uuid) || typeof body.table !== 'string' || !tables.includes(body.table)) return reply({ error: 'Seleção inválida' }, 400);
      const passwordVerified = isAdmin ? false : await verifyPassword();
      const { data, error } = await admin.rpc('ado_delete_records', {
        p_actor: actor.id, p_table: body.table, p_ids: body.ids, p_password_verified: passwordVerified,
      });
      if (error) throw new RequestError(error.message);
      return reply({ ok: true, count: data });
    }
    if (!isAdmin) return reply({ error: 'Administrador necessário' }, 403);
    if (body.action === 'users') {
      const { data, error } = await admin.rpc('ado_admin_list_users', { p_actor: actor.id });
      if (error) throw new RequestError(error.message);
      return reply({ users: data });
    }
    if (body.action === 'history') {
      const { data, error } = await admin.rpc('ado_admin_history', { p_actor: actor.id });
      if (error) throw new RequestError(error.message);
      return reply({ events: data });
    }
    if (body.action === 'update_user') {
      if (!uuid(body.id) || typeof body.role !== 'string' || !roles.includes(body.role) || typeof body.active !== 'boolean' || !Array.isArray(body.tabs) || body.tabs.length > tabs.length || !body.tabs.every(t => typeof t === 'string' && tabs.includes(t))) return reply({ error: 'Permissões inválidas' }, 400);
      const { error } = await admin.rpc('ado_admin_update_user', {
        p_actor: actor.id, p_id: body.id, p_role: body.role, p_active: body.active, p_tabs: [...new Set(body.tabs)],
      });
      if (error) throw new RequestError(error.message);
      return reply({ ok: true });
    }
    if (body.action === 'create_user') {
      if (typeof body.email !== 'string' || body.email.length > 254 || !/^\S+@\S+\.\S+$/.test(body.email.trim()) || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 120 || typeof body.role !== 'string' || !roles.includes(body.role) || typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) return reply({ error: 'Confira nome, e-mail, perfil e senha inicial de 12 a 128 caracteres' }, 400);
      const email = body.email.trim().toLowerCase();
      const name = body.name.trim();
      const password = body.password;
      body.password = '';
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, password, user_metadata: { name } });
      if (error) throw new RequestError(error.message);
      if (!data.user) throw new RequestError('Não foi possível criar a conta', 503);
      try {
        // Fica inativa até a autorização ser conferida novamente dentro da transação.
        const { error: pendingError } = await admin.from('painel_perfis').upsert({
          id: data.user.id, email, nome: name, perfil: 'visitante', ativo: false, abas: [],
        });
        if (pendingError) throw pendingError;
        const { error: profileError } = await admin.rpc('ado_admin_create_profile', {
          p_actor: actor.id, p_id: data.user.id, p_role: body.role, p_email: email, p_name: name,
        });
        if (profileError) throw profileError;
      } catch (failure) {
        const { error: cleanupError } = await admin.auth.admin.deleteUser(data.user.id);
        if (cleanupError) throw new RequestError('A criação não foi concluída e a conta Auth não pôde ser removida. O administrador precisa conferir a conta antes de tentar novamente.', 503);
        throw new RequestError(failure instanceof Error ? failure.message : 'Não foi possível liberar o perfil');
      }
      return reply({ ok: true, id: data.user.id });
    }
    return reply({ error: 'Ação inválida' }, 400);
  } catch (e) {
    return reply({ error: e instanceof RequestError ? e.message : 'Não foi possível concluir' }, e instanceof RequestError ? e.status : 500);
  }
});
