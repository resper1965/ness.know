// Mensagem para mandar a quem vai usar a chave (Teams, e-mail, WhatsApp): o que é, o que a chave libera, a receita do agente e os cuidados.
// Função pura, para a tela de Chaves e para os testes.

/**
 * @param {{ nome: string, pacotes: string[], agente: string, onde: string, receita: string, conferir: string }} d
 * @returns {string}
 */
export function mensagemPronta({ nome, pacotes, agente, onde, receita, conferir }) {
  return [
    "Olá! Segue o seu acesso ao ness.know, a base de normas, leis e frameworks da NESS que o seu agente de IA consulta (somente leitura).",
    "",
    `Chave: ${nome}`,
    `Pacotes liberados: ${pacotes.length ? pacotes.join("; ") : "nenhum"}`,
    "",
    `Agente: ${agente}`,
    `Onde configurar: ${onde}`,
    "",
    receita,
    "",
    "Para conferir se a chave funciona (resposta 401 = chave errada ou revogada):",
    conferir,
    "",
    "Cuidados:",
    "- A chave é pessoal. Não a repasse nem a coloque em ticket, chat ou Git.",
    "- Se perdê-la ou suspeitar que vazou, avise para revogarmos e gerarmos outra.",
    "- As respostas citam documento, versão e seção. Confira o texto antes de usar em decisão formal.",
  ].join("\n");
}

/**
 * Mensagem para a empresa que vai subir o próprio conteúdo: para que serve, o passo a passo na página /enviar e os cuidados com a chave.
 * @param {{ empresa: string, pacote: string, endereco: string, token: string, validade: string }} d
 * @returns {string}
 */
export function mensagemEnvio({ empresa, pacote, endereco, token, validade }) {
  return [
    `Olá! Segue o acesso para ${empresa} enviar documentos ao ness.know, a base de conhecimento da NESS.`,
    "",
    `Pacote: ${pacote}`,
    `Chave de envio: ${token}`,
    `Validade: ${validade}`,
    "",
    "Como enviar:",
    `1. Abra ${endereco} (não precisa de login).`,
    "2. Cole a chave e clique em Entrar. A página mostra o pacote e quantos documentos já foram usados.",
    "3. Escolha os arquivos (PDF, Word, HTML, CSV, texto ou Markdown, até 15 MB cada) e clique em Enviar.",
    "4. Acompanhe o andamento: Pronto, Processando ou Falhou. O título do documento é o nome do arquivo.",
    "",
    "Cuidados:",
    "- Os documentos ficam disponíveis só para o ambiente da sua empresa. Enviar de novo um arquivo com o mesmo nome substitui a versão anterior.",
    "- A chave só envia: ela não lê nada. A página não guarda a chave, então informe de novo ao recarregar.",
    "- Não repasse a chave nem a coloque em ticket, chat ou Git. Se perdê-la ou suspeitar que vazou, avise para revogarmos e gerarmos outra.",
  ].join("\n");
}
