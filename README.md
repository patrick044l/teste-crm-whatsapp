# CRM de WhatsApp

**Veja funcionando:** [Simulador](https://teste-crm-whatsapp.vercel.app) | [CRM](https://teste-crm-whatsapp.vercel.app/crm.html)

> O site é público e não tem login. Para testar, use um nome e um telefone inventados.

Um ambiente simples de mensageria, com duas telas:

- **Simulador de WhatsApp** (`/`): o cliente informa nome e telefone, envia mensagens e vê as respostas.
- **CRM** (`/crm.html`): o atendente vê os contatos, abre o histórico da conversa, responde e muda o status (`Novo`, `Em atendimento`, `Fechado`).

O simulador envia cada mensagem para o back-end, como faria uma integração com o WhatsApp, e o back-end salva no banco. A resposta do atendente faz o caminho contrário.

```
Simulador  ⇄  Back-end  ⇄  CRM
                 ⇅
             Supabase
```

As duas telas buscam novidades a cada 3 segundos, sem precisar de F5.

### Regras de status

| O que acontece | Status do contato |
|---|---|
| Cliente escreve pela primeira vez | `Novo` |
| Atendente responde um contato `Novo` | `Em atendimento` |
| Atendente encerra e marca no CRM | `Fechado` |
| Cliente `Fechado` escreve de novo | `Em atendimento` |

## Por que escolhi essa stack

- **Node.js + Express:** uso JavaScript no front e no back, e criar um webhook com Express é direto.
- **HTML + Tailwind (CDN) + JavaScript puro:** são só duas telas, sem etapa de build e fáceis de ler.
- **Supabase:** banco PostgreSQL pronto, que eu já uso no dia a dia, e com Realtime para as próximas melhorias.
- **Vercel:** publica direto a partir do GitHub; o projeto já tem o `vercel.json`.

## Como rodar no seu computador

Você precisa do [Node.js](https://nodejs.org) 22 ou superior e de uma conta no [Supabase](https://supabase.com).

### 1. Baixe o projeto e instale as bibliotecas
Clone este repositório, entre na pasta e rode:
```bash
npm install
```

### 2. Crie as tabelas
No **SQL Editor** do seu projeto Supabase, rode:
```sql
create table contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  status text default 'Novo',
  created_at timestamptz default now(),
  last_message_at timestamptz default now(), -- hora da última mensagem do cliente
  typing_at timestamptz -- última vez que o atendente digitou para este contato
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references contacts (id) on delete cascade,
  sender text not null, -- 'cliente' ou 'atendente'
  content text not null,
  read boolean not null default false, -- o atendente já viu?
  created_at timestamptz default now()
);

-- deixa rápida a busca do histórico de um contato
create index messages_contact_id_created_at_idx on messages (contact_id, created_at);

-- permite que o back-end leia e grave nas tabelas
grant select, insert, update, delete on contacts, messages to service_role;
```

### 3. Configure as chaves
Copie o modelo:
```bash
cp .env.example .env
```
Abra o `.env` e preencha:

| Variável | Onde encontrar no Supabase |
|---|---|
| `SUPABASE_URL` | Project Settings → Data API |
| `SUPABASE_KEY` | Project Settings → API Keys → Secret key |

A chave secreta fica só no back-end. O arquivo `.env` não vai para o GitHub.

### 4. Ligue o servidor
```bash
npm run dev
```
- Simulador: http://localhost:3000
- CRM: http://localhost:3000/crm.html

## Rotas da API

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/api/webhook/message` | Recebe `phone`, `name` e `message` do cliente e salva |
| `GET` | `/api/contacts` | Lista os contatos e quantas mensagens de cada um não foram lidas |
| `GET` | `/api/contacts/phone/:phone` | Diz se um telefone já conversou antes e devolve o id do contato |
| `GET` | `/api/messages/:contactId` | Mostra o histórico de um contato |
| `POST` | `/api/messages/:contactId` | Recebe `message` com a resposta do atendente e salva |
| `PATCH` | `/api/messages/:contactId/read` | Marca as mensagens do cliente como lidas |
| `PATCH` | `/api/contacts/:contactId/status` | Muda o status |
| `POST` | `/api/contacts/:contactId/typing` | Avisa que o atendente está digitando |
| `GET` | `/api/contacts/:contactId/typing` | Diz se o atendente está digitando agora |

## Decisões do MVP

- **Sem login:** o projeto não tem login, por isso deixei o RLS do Supabase desativado. Em produção, eu ativaria o RLS com políticas por usuário autenticado.
- **Busca a cada 3 segundos:** é simples e atende bem a poucos usuários. Com muitos, eu trocaria pelo Realtime do Supabase, em que o banco avisa quando chega mensagem.
- **Telefone só com números no banco:** as telas mostram `(44) 99999-9999`, mas o banco guarda `44999999999`, para o mesmo telefone não virar dois contatos.
- **Ordem da lista:** só a mensagem do cliente faz o contato subir. A resposta do atendente não conta, para quem está esperando continuar à vista.
- **"Digitando..." guardado no banco:** na Vercel, a memória do servidor pode se perder entre um pedido e outro, então a hora da última digitação fica na tabela `contacts`.
- **Áudio só visual:** o botão de microfone simula a gravação e salva um texto, como `🎤 Áudio (0:04)`. Nenhum som é gravado.
- **Dados conferidos duas vezes:** a tela avisa na hora, e o back-end confere de novo, porque um pedido pode chegar sem passar pela tela.

## Próximos passos

- Trocar a busca a cada 3 segundos pelo Realtime do Supabase
- Automação de status com n8n
