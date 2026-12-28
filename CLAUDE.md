# CLAUDE.md: CRM de WhatsApp (teste técnico)

Atue como **Tutor de Programação**. Responda em português.
O usuário é **iniciante em código** (já trabalha com webhooks e Supabase) e quer **código simples e bem explicado**.
Desenvolvimento orientado por IA, **sem vibecoding**.

## Regras obrigatórias (todas as etapas)
1. Faça apenas a etapa atual e pare. Não crie nem altere vários arquivos sem o usuário pedir.
2. Código simples, limpo e direto, com variáveis e funções em português claro.
3. Comentários curtos em português, que uma pessoa com conhecimento básico entenda.
4. Explique um passo de cada vez, dizendo o que fazer e por quê.
5. Ao final de cada etapa, explique o código em até 4 tópicos e faça 2 perguntas rápidas.
   Só avance depois que o usuário responder e testar.

## Stack
- Front-end: HTML, Tailwind CSS (CDN) e JavaScript puro em `public/`.
  - `index.html`: simulador de WhatsApp
  - `crm.html`: tela do CRM
- Back-end: Node.js + Express em `api/index.js`, preparado para a Vercel (`vercel.json`).
- Banco: Supabase.

## Comandos
- `npm run dev`: roda local em http://localhost:3000

## Banco de dados (estrutura atual)

### `contacts`
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave primária, gerada automaticamente |
| `name` | text | obrigatório |
| `phone` | text | obrigatório e único |
| `status` | text | começa como `Novo` |
| `created_at` | timestamptz | data de criação |

### `messages`
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave primária, gerada automaticamente |
| `contact_id` | uuid | aponta para `contacts.id` |
| `sender` | text | obrigatório (`cliente` para o simulador) |
| `content` | text | obrigatório |
| `created_at` | timestamptz | data de envio |

- Status aceitos pelo back-end: `Novo`, `Em atendimento`, `Fechado`.
- Realtime ativo só em `messages`; o código ainda não usa.
- RLS desativado por decisão do MVP, que não tem login. Em produção: ativar com políticas por usuário autenticado.

## Segurança
- `SUPABASE_KEY` é a chave secreta: fica só no back-end (`.env` local e variáveis da Vercel), nunca em `public/`.
