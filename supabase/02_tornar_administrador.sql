-- Rodar DEPOIS de criar o seu usuário em Authentication > Users > Add user
-- (e-mail: SEUNOME@adco.app, marcar "Auto Confirm User").
-- Troque 'SEUNOME' pelo usuário que você escolheu.
update public.perfis set papel = 'gestor', obra = null
where id = (select id from auth.users where email = 'SEUNOME@adco.app');

select u.email, p.papel from public.perfis p join auth.users u on u.id = p.id;
