# Mesa de Combate · Final Fantasy RPG

Site de combate **ao vivo** para o grupo: todo mundo entra com o código da mesa e vê,
em tempo real, os personagens nos 6 lugares (Front/Back Row), os inimigos, HP, MP,
condições, ordem de iniciativa, rolagens de dados e o cenário de fundo.

- **Interface:** React 18 + TypeScript, empacotado com Vite
- **Dados e tempo real:** Supabase (PostgreSQL + Realtime + Storage)
- **Hospedagem:** Vercel
- **Custo:** zero nos planos gratuitos, sem cadastrar cartão

---

## 1. Como as peças se encaixam

```
 Navegador (cada player)                 Supabase (nuvem)
 ┌──────────────────────────┐            ┌─────────────────────────────┐
 │ React (a tela)           │  lê/grava  │ PostgreSQL: rooms,          │
 │  └ lib/api.ts ───────────┼──────────► │   combatants, rolls         │
 │  └ hooks/useRoom.ts ◄────┼─────────── │ Realtime: avisa toda mudança│
 │      (escuta mudanças)   │  WebSocket │ Storage: fotos e cenários   │
 └──────────────────────────┘            └─────────────────────────────┘
          ▲  arquivos do site (HTML/JS/CSS) vêm da Vercel
```

1. Alguém clica em "Dano 12", e o site chama a função `adjust_stats` no banco.
2. O banco soma o valor e salva. Como a conta é feita lá, dois cliques ao mesmo tempo não se atropelam.
3. O Supabase Realtime avisa todos os navegadores conectados na mesa.
4. O `useRoom` recebe o aviso, atualiza o estado do React e a tela de todo mundo redesenha.

### Pastas

| Caminho | O que é |
|---|---|
| `supabase/schema.sql` | Todo o banco: tabelas, regras de acesso, tempo real, funções e bucket de imagens |
| `src/lib/types.ts` | Tipos TypeScript iguais às tabelas |
| `src/lib/supabase.ts` | Cria o cliente do Supabase com as variáveis de ambiente |
| `src/lib/api.ts` | Única parte que conversa com o banco (criar mesa, dano, turno, upload…) |
| `src/hooks/useRoom.ts` | Carrega a mesa e escuta o tempo real, incluindo quem está online |
| `src/lib/dice.ts` | Rolador com Boons/Banes e Crítico do FF RPG |
| `src/lib/conditions.ts` | Condições do livro com resumo |
| `src/lib/importSheet.ts` | Lê o `.json` exportado pela ficha |
| `src/components/…` | Telas e peças: `Home`, `RoomPage`, `Battlefield`, `CombatantCard`, `CombatantPanel`, `InitiativePanel`, `DicePanel`, `RoomSettings` |
| `src/styles.css` | Visual, incluindo o layout de celular |

---

## 2. Publicar (uns 15 minutos, uma vez só)

### Passo 1: criar o banco no Supabase
1. Entre em **https://supabase.com**, crie uma conta (pode ser com o GitHub) e clique em **New project**.
   Escolha um nome, uma senha de banco (guarde-a) e a região **South America (São Paulo)**.
2. Quando o projeto terminar de criar, vá em **SQL Editor → New query**.
3. Abra o arquivo `supabase/schema.sql`, copie **tudo**, cole no editor e clique em **Run**.
   Deve aparecer *Success. No rows returned*.
4. Vá em **Project Settings → API** (ou **Data API**) e copie dois valores:
   - **Project URL**, algo como `https://abcd1234.supabase.co`
   - **anon public key**, uma chave longa que começa com `eyJ…`

### Passo 2: testar no seu PC (opcional, mas recomendado)
Precisa do **Node.js 18 ou mais novo** (https://nodejs.org). Na pasta do projeto:

```bash
cp .env.example .env.local      # no Windows: copy .env.example .env.local
# abra o .env.local e cole a URL e a chave anon
npm install
npm run dev
```
Abra o endereço que aparecer (normalmente `http://localhost:5173`). Para testar o tempo real, abra em duas abas.

### Passo 3: subir o código para o GitHub
1. Crie um repositório novo em https://github.com/new (pode ser privado).
2. Na pasta do projeto:
```bash
git init
git add .
git commit -m "Mesa de combate"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/ff-combate.git
git push -u origin main
```
O `.gitignore` já impede que o `.env.local` vá para o GitHub.

### Passo 4: publicar na Vercel
1. Entre em **https://vercel.com** com o GitHub e clique em **Add New → Project**.
2. Escolha o repositório `ff-combate`. A Vercel reconhece sozinha que é **Vite**.
3. Em **Environment Variables**, cadastre:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = a anon key
4. Clique em **Deploy**. Em cerca de 1 minuto sai um link `https://ff-combate-xxxx.vercel.app`.

Pronto. Cada `git push` depois disso publica a versão nova sozinho.

---

## 3. Usando na mesa

1. Você abre o site, coloca seu nome e clica em **Criar mesa nova**. Sai um código como `FF-7K2Q`.
2. Clique no código no topo para **copiar o link** e mande no grupo.
3. Cada amigo abre o link, digita o nome e clica no lugar vazio. Ali ele preenche o personagem
   ou usa **Importar da ficha (.json)**, que puxa nome, HP, MP, condições e foto.
4. **Inimigos:** use **+ Inimigo** na Front ou Back Row. A opção **Esconder os números** faz a tela mostrar só a barra em %.
5. **Iniciativa:** cada um digita o valor rolado, depois clique em **▶ Começar combate** e **▶ Próximo turno**.
   Ao dar a volta, começa uma nova Rodada e as condições perdem 1 de duração sozinhas.
6. **Dano e cura:** clique no cartão, digite o valor e clique em **Dano** ou **Cura**. Também há botões rápidos ±1/5/10.
7. **Mover:** arraste o cartão para outro lugar. Soltar num lugar ocupado troca os dois. No celular, use **Mover para** no painel.
8. **Cenário:** no botão 🖼, escolha um pronto, envie uma imagem ou cole um link.
9. **Dados:** digite a fórmula (`d20+5`, `2d6+3`…), marque Boons/Banes e clique em **Rolar**. Todo mundo vê o resultado.

---

## 4. Segurança e limites (importante ler)

- Vocês escolheram **"qualquer um mexe em tudo"**. Por isso as regras (RLS) liberam ler e gravar para quem
  tem a chave pública do site. Quem não sabe o código da mesa não a acha pela interface. Mesmo assim,
  **não use o site para nada sigiloso**.
- A chave **anon** é pública por natureza e pode ficar no site. **Nunca** coloque a chave `service_role` no projeto.
- Os limites do plano gratuito do Supabase sobram para um grupo: cerca de 500 MB de banco, 1 GB de imagens e
  200 conexões em tempo real ao mesmo tempo e 5 GB de tráfego por mês (cada vez que alguém carrega fotos e cenários). As fotos são reduzidas para 512 px e os cenários para 1920 px antes do envio.
- **Projetos gratuitos do Supabase são pausados depois de 7 dias sem uso.** Basta entrar no painel do Supabase
  e clicar em **Restore** (nada é perdido). Usando toda semana, isso nem acontece.

---

## 5. Comandos

| Comando | Faz o quê |
|---|---|
| `npm run dev` | Servidor local com recarga automática |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run build` | Gera a versão de produção em `dist/` (é o que a Vercel roda) |
| `npm run preview` | Abre a versão de produção localmente |

## 6. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Tela "Falta configurar o Supabase" | Variáveis `VITE_…` não cadastradas na Vercel. Depois de cadastrar, faça **Redeploy**. |
| "Não achei a mesa" | Código digitado errado ou mesa apagada |
| A tela não atualiza sozinha | O `schema.sql` não rodou inteiro. Rode de novo: ele pode ser executado várias vezes. |
| Erro ao enviar foto | O bucket `imagens` não foi criado. Rode o `schema.sql` de novo. |
| Bolinha vermelha no topo | Caiu a conexão. O site reconecta e recarrega sozinho. |
