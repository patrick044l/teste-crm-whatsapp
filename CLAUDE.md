# CLAUDE.md: CRM de WhatsApp (teste técnico)

Preciso criar um simulador de WhatsApp que manda mensagens para um CRM, onde o atendente vê o histórico e responde.

Quero criar junto com você, sem vibecoding. Me explique passo a passo, mostre o código antes de colocar no arquivo e espere eu testar e ver se tem algum erro. Em qualquer dúvida, quero respostas antes de continuar.

O código deve ser simples, limpo e comentado em português. Vamos trabalhar com planos: antes de qualquer implantação, crie um plano com o que vai ser feito, passo a passo.

Só damos continuidade na produção depois que eu liberar.

## Regras obrigatórias (todas as etapas)
1. Faça apenas a etapa atual e pare. Não crie nem altere vários arquivos sem o usuário pedir.
2. Código simples, limpo e direto, com variáveis e funções em português claro.
3. Comentários curtos em português, que uma pessoa com conhecimento básico entenda.
4. Explique um passo de cada vez, dizendo o que fazer e por quê.
5. Ao final de cada etapa, explique o código em até 4 tópicos e faça 2 perguntas rápidas.
   Só avance depois que o usuário responder e testar.
6. Quando o usuário testar e aprovar uma etapa, atualize este arquivo: o que mudou, a decisão tomada e o erro corrigido.

## Stack
- Front-end: HTML, Tailwind CSS (CDN) e JavaScript puro em `public/`.
  - `index.html`: simulador de WhatsApp
  - `crm.html`: tela do CRM
- Back-end: Node.js + Express em `api/index.js`.
- Publicado na Vercel (`vercel.json`): https://teste-crm-whatsapp.vercel.app. Cada `git push` na `main` publica de novo.
- Banco: Supabase.
- IA: Claude Haiku 5.5, pela biblioteca `@anthropic-ai/sdk`, só no back-end.

## Comandos
- `npm run dev`: roda local em http://localhost:3000

## O que já funciona

**Simulador (`index.html`)**
- Tela 1 pede nome e telefone; tela 2 mostra só a conversa, com o botão "Criar Novo Perfil" para voltar.
- O telefone ganha o formato `(44) 99999-9999` enquanto a pessoa digita.
- Os tracinhos ficam azuis quando o atendente lê, e "digitando..." aparece no alto da conversa.
- O botão de áudio só simula a gravação: salva um texto, como `🎤 Áudio (0:04)`.

**CRM (`crm.html`)**
- Lista de contatos à esquerda e três colunas por status.
- A conversa abre em uma janela na frente; dá para responder, mudar o status e sair do contato.
- Contato com mensagem não lida muda de cor e mostra a quantidade, até o atendente abrir.

**Sugestão de resposta com IA (testada e aprovada pelo usuário em 28/12/2026)**
- O botão "Sugerir resposta" do CRM chama `POST /api/messages/:contactId/suggestion`. A IA lê o final da conversa e o rascunho aparece no campo.
- As regras da IA ficam em `REGRAS_DA_IA` (`api/index.js`): português, até 3 frases e não inventar preços nem prazos.
- O campo de resposta virou `textarea`, porque em uma linha só a sugestão ficava cortada. Enter envia e Shift + Enter pula linha.
- Se a IA falhar (sem chave, sem crédito, fora do ar), só a sugestão para; o resto do CRM continua.
- Está no ar: a chave `ANTHROPIC_API_KEY` fica na Vercel, e o usuário testou no site publicado em 28/12/2026.
- Medido em um pedido: 1,7 segundo e cerca de US$ 0,00006. O limite de espera é de 20 segundos; dá para baixar.

## Falta fazer
- [ ] Confirmar o limite de gasto da chave da IA, porque o site é público e não tem login

## Decisões do usuário (não mude sem perguntar)
- **Código novo:** é montado junto. Mostre e explique cada pedaço antes de colocar no arquivo, e espere o ok.
- **IA:** modelo Claude Haiku 5.5, o mais barato, porque as mensagens são simples. Ela só sugere; quem envia é o atendente. O uso é opcional: a IA só é chamada quando o atendente clica no botão, nunca sozinha. Se já houver texto no campo, a tela pergunta antes de trocar.
- **Status:** cliente que escreve pela primeira vez é `Novo`; quando o atendente responde, vira `Em atendimento`. Cliente `Fechado` que escreve de novo volta para `Em atendimento`, porque já é conhecido.
- **Sem n8n:** o back-end já muda o status sozinho, então o n8n não é necessário.
- **Ordem da lista:** só a mensagem do cliente faz o contato subir; a resposta do atendente não.
- **Quem é o contato:** o telefone identifica, porque não se repete. O nome pode se repetir, por isso o simulador pede nome e sobrenome.
- **Primeira mensagem:** é escrita dentro da conversa, não na tela de perfil. O contato só é criado quando ela é enviada.

## Erros encontrados nos testes do usuário

| O que aconteceu | Por quê | Como foi corrigido |
|---|---|---|
| A mensagem nova só aparecia no CRM com F5 | A tela buscava os dados uma vez só, ao abrir | As telas buscam novidades a cada 3 segundos |
| Um telefone incompleto (`4483`) virou contato | Só a tela conferia o telefone | O back-end também confere e recusa |
| Não dava para sair de um contato aberto no CRM | A tela só trocava de um contato para outro | A conversa virou uma janela que fecha |
| O perfil do simulador sumia com F5 | Ele ficava só na memória da página | O perfil fica guardado no `localStorage` até clicar em "Criar Novo Perfil" |
| Ao voltar para a mesma conta, o histórico não aparecia | O simulador só sabia o id do contato depois de enviar uma mensagem | Ao abrir a conversa, ele procura o contato pelo telefone (`GET /api/contacts/phone/:phone`) |

## Banco de dados (estrutura atual)

### `contacts`
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave primária, gerada automaticamente |
| `name` | text | obrigatório |
| `phone` | text | obrigatório e único |
| `status` | text | começa como `Novo` |
| `created_at` | timestamptz | data de criação |
| `last_message_at` | timestamptz | hora da última mensagem do cliente; ordena a lista do CRM |
| `typing_at` | timestamptz | última vez que o atendente digitou; mostra o "digitando..." no simulador |

### `messages`
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave primária, gerada automaticamente |
| `contact_id` | uuid | aponta para `contacts.id` |
| `sender` | text | obrigatório: `cliente` (simulador) ou `atendente` (CRM) |
| `content` | text | obrigatório |
| `read` | boolean | começa como `false`; vira `true` quando o atendente abre a conversa |
| `created_at` | timestamptz | data de envio |

- Status aceitos pelo back-end: `Novo`, `Em atendimento`, `Fechado`.
- Índice em `messages` (`contact_id`, `created_at`): deixa rápida a busca do histórico.
- Realtime ativo em `contacts` e `messages`; o código ainda não usa, as telas buscam novidades a cada 3 segundos.
- RLS desativado por decisão do MVP, que não tem login. Em produção: ativar com políticas por usuário autenticado.

## Segurança
- `SUPABASE_KEY` é a chave secreta: fica só no back-end (`.env` local e variáveis da Vercel), nunca em `public/`.
- `ANTHROPIC_API_KEY` (IA) segue a mesma regra. Teste pago só com o ok do usuário.
