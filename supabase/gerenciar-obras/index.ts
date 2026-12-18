// Edge Function "gerenciar-obras" do ADCO.
// Publicar pelo painel: Edge Functions > Deploy a new function > Via Editor,
// nome exatamente "gerenciar-obras", e DESLIGAR "Verify JWT" (ela valida sozinha).
// Ações (só para quem tem papel gestor): listar, criar, senha, ativo, obra, excluir.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const DOM = "adco.app";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    // chave de administrador: a antiga (service_role) ou a nova (secret), conforme o projeto
    let chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!chave) { try { const o = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); chave = o.default || Object.values(o)[0] as string || ""; } catch (_) { /* */ } }
    if (!chave) return res({ erro: "Chave de administrador do Supabase não encontrada na função" }, 500);
    const adm = createClient(url, chave, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!jwt) return res({ erro: "Faça login novamente" }, 401);
    const { data: u, error: eu } = await adm.auth.getUser(jwt);
    if (eu || !u?.user) return res({ erro: "Faça login novamente" }, 401);
    const { data: pf } = await adm.from("perfis").select("papel").eq("id", u.user.id).maybeSingle();
    if (pf?.papel !== "gestor") return res({ erro: "Só o administrador pode gerenciar logins" }, 403);

    const b = await req.json().catch(() => ({}));
    const acao = b.acao;
    const loginDeObra = async (id: string) => {
      const { data } = await adm.from("perfis").select("papel,obra").eq("id", id).maybeSingle();
      if (!data || data.papel !== "obra") throw new Error("Esse login não é de unidade");
      return data;
    };

    if (acao === "listar") {
      const { data: ps, error } = await adm.from("perfis").select("id,obra,nome").eq("papel", "obra");
      if (error) throw error;
      const { data: us } = await adm.auth.admin.listUsers({ perPage: 1000 });
      const logins = (ps || []).map((p) => {
        const x = us?.users.find((z) => z.id === p.id);
        const ban = x?.banned_until ? new Date(x.banned_until) > new Date() : false;
        return { id: p.id, obra: p.obra, usuario: (x?.email || "").split("@")[0], ativo: !ban, ultimo: x?.last_sign_in_at || null };
      }).sort((a, c) => String(a.obra).localeCompare(String(c.obra), "pt-BR", { numeric: true }));
      return res({ logins });
    }
    if (acao === "criar") {
      const obra = String(b.obra || "").trim(), usuario = String(b.usuario || "").trim().toLowerCase(), senha = String(b.senha || "");
      if (!obra) return res({ erro: "Informe a unidade" }, 400);
      if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return res({ erro: "Usuário inválido: use 3 a 40 letras minúsculas, números, ponto ou traço" }, 400);
      if (senha.length < 6) return res({ erro: "A senha precisa ter pelo menos 6 caracteres" }, 400);
      const { data: c, error } = await adm.auth.admin.createUser({ email: `${usuario}@${DOM}`, password: senha, email_confirm: true, user_metadata: { nome: obra, papel: "obra", obra } });
      if (error) return res({ erro: /already|registered|exists/i.test(error.message) ? "Esse usuário já existe" : error.message }, 400);
      const { error: e2 } = await adm.from("perfis").upsert({ id: c.user!.id, nome: obra, papel: "obra", obra });
      if (e2) { await adm.auth.admin.deleteUser(c.user!.id); return res({ erro: "Não foi possível criar o perfil: " + e2.message }, 400); }
      return res({ ok: true, id: c.user!.id });
    }
    if (acao === "senha") {
      await loginDeObra(b.id);
      if (String(b.senha || "").length < 6) return res({ erro: "A senha precisa ter pelo menos 6 caracteres" }, 400);
      const { error } = await adm.auth.admin.updateUserById(b.id, { password: b.senha });
      if (error) throw error; return res({ ok: true });
    }
    if (acao === "ativo") {
      await loginDeObra(b.id);
      const { error } = await adm.auth.admin.updateUserById(b.id, { ban_duration: b.ativo ? "none" : "876000h" });
      if (error) throw error; return res({ ok: true });
    }
    if (acao === "obra") {
      await loginDeObra(b.id);
      const { error } = await adm.from("perfis").update({ obra: String(b.obra || "").trim(), nome: String(b.obra || "").trim() }).eq("id", b.id);
      if (error) throw error; return res({ ok: true });
    }
    if (acao === "excluir") {
      await loginDeObra(b.id);
      const { error } = await adm.auth.admin.deleteUser(b.id);
      if (error) {
        // se o banco não deixar apagar, desativa para sempre e libera o nome de usuário
        const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        await adm.auth.admin.updateUserById(b.id, { email: `excluido.${d}.${b.id}@${DOM}`, ban_duration: "876000h" });
        await adm.from("perfis").delete().eq("id", b.id);
      }
      return res({ ok: true });
    }
    return res({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    return res({ erro: (e as Error).message || String(e) }, 400);
  }
});
