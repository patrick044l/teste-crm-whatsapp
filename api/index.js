// Servidor do CRM: recebe as mensagens, salva no Supabase e entrega os dados para as telas

require('dotenv').config(); // lê as chaves guardadas no arquivo .env
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// Os únicos status que um contato pode ter
const STATUS_PERMITIDOS = ['Novo', 'Em atendimento', 'Fechado'];

app.use(cors()); // permite chamadas vindas de outros endereços
app.use(express.json()); // entende os dados enviados em JSON
app.use(express.static('public')); // entrega as telas da pasta public

// Mostra o motivo no terminal e manda um aviso simples para a tela
function responderErro(res, erro) {
  console.error(erro.message);
  return res.status(500).json({ erro: 'Erro no servidor. Tente de novo.' });
}

// Pedido que chega com defeito, como uma mensagem grande demais (o Express exige os 4 parâmetros)
function tratarPedidoComDefeito(erro, req, res, next) {
  console.error(erro.message);
  res.status(erro.status || 500).json({ erro: 'Não foi possível ler o pedido.' });
}

// Recebe a mensagem do simulador, como se viesse do WhatsApp
async function receberMensagem(req, res) {
  // Os dados chegam com nomes em inglês e ganham nomes em português
  const { phone, name, message } = req.body || {};
  // Guarda só os números, para o mesmo telefone não virar dois contatos
  const telefone = String(phone || '').replace(/\D/g, '');
  const nome = String(name || '').trim(); // tira os espaços sobrando
  const texto = String(message || '').trim();

  if (!telefone || !nome || !texto) {
    return res.status(400).json({ erro: 'Envie phone, name e message' });
  }

  // Com DDD, telefone fixo tem 10 números e celular tem 11
  if (telefone.length < 10) {
    return res.status(400).json({ erro: 'Envie o telefone completo, com DDD' });
  }

  // Anota a hora desta mensagem, para o contato subir na lista do CRM
  const horaDaMensagem = new Date().toISOString();

  // O telefone identifica o contato: se já existe, atualiza o nome e a hora; se não, cria
  const { data: contato, error: erroContato } = await supabase
    .from('contacts')
    .upsert({ phone: telefone, name: nome, last_message_at: horaDaMensagem }, { onConflict: 'phone' })
    .select()
    .single();

  if (erroContato) return responderErro(res, erroContato);

  // Cliente fechado que escreve de novo volta para "Em atendimento"
  if (contato.status === 'Fechado') {
    const { error: erroStatus } = await supabase
      .from('contacts')
      .update({ status: 'Em atendimento' })
      .eq('id', contato.id);

    if (erroStatus) return responderErro(res, erroStatus);

    contato.status = 'Em atendimento';
  }

  // Salva a mensagem ligada ao contato, marcando que quem enviou foi o cliente
  const { data: mensagem, error: erroMensagem } = await supabase
    .from('messages')
    .insert({ contact_id: contato.id, sender: 'cliente', content: texto })
    .select()
    .single();

  if (erroMensagem) return responderErro(res, erroMensagem);

  res.status(201).json({ contato, mensagem });
}

// Lista os contatos para o CRM: quem escreveu por último aparece primeiro
async function carregarContatos(req, res) {
  const { data: contatos, error } = await supabase
    .from('contacts')
    .select('*')
    .order('last_message_at', { ascending: false });

  if (error) return responderErro(res, error);

  res.json(contatos);
}

// Busca a conversa de um contato, da mensagem mais antiga para a mais nova
async function carregarMensagens(req, res) {
  const { data: mensagens, error } = await supabase
    .from('messages')
    .select('*')
    .eq('contact_id', req.params.contactId)
    .order('created_at', { ascending: true });

  if (error) return responderErro(res, error);

  res.json(mensagens);
}

// Salva a resposta que o atendente escreveu no CRM
async function responderCliente(req, res) {
  const { contactId } = req.params;
  const { message } = req.body || {};
  const texto = String(message || '').trim(); // tira os espaços sobrando

  if (!texto) {
    return res.status(400).json({ erro: 'Escreva uma mensagem' });
  }

  // Cliente novo que recebe resposta passa para "Em atendimento"
  const { error: erroStatus } = await supabase
    .from('contacts')
    .update({ status: 'Em atendimento' })
    .eq('id', contactId)
    .eq('status', 'Novo');

  if (erroStatus) return responderErro(res, erroStatus);

  // Salva a mensagem, marcando que quem enviou foi o atendente
  const { data: mensagem, error: erroMensagem } = await supabase
    .from('messages')
    .insert({ contact_id: contactId, sender: 'atendente', content: texto })
    .select()
    .single();

  if (erroMensagem) return responderErro(res, erroMensagem);

  res.status(201).json(mensagem);
}

// Muda o status de um contato
async function atualizarStatus(req, res) {
  const { status } = req.body || {};

  if (!STATUS_PERMITIDOS.includes(status)) {
    return res.status(400).json({ erro: `O status deve ser: ${STATUS_PERMITIDOS.join(', ')}` });
  }

  const { data: contato, error } = await supabase
    .from('contacts')
    .update({ status })
    .eq('id', req.params.contactId)
    .select()
    .maybeSingle();

  if (error) return responderErro(res, error);
  if (!contato) return res.status(404).json({ erro: 'Contato não encontrado' });

  res.json(contato);
}

// Rotas: cada endereço chama uma das funções acima
app.post('/api/webhook/message', receberMensagem);
app.get('/api/contacts', carregarContatos);
app.get('/api/messages/:contactId', carregarMensagens);
app.post('/api/messages/:contactId', responderCliente);
app.patch('/api/contacts/:contactId/status', atualizarStatus);
app.use(tratarPedidoComDefeito); // fica por último, para pegar os erros das rotas acima

// No seu computador, este trecho liga o servidor; na Vercel, quem liga é a própria Vercel
if (require.main === module) {
  const porta = process.env.PORT || 3000;
  app.listen(porta, () => console.log(`Servidor rodando em http://localhost:${porta}`));
}

module.exports = app;
