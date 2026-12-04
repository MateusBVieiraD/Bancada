# Bancada Mobile

Aplicativo Expo para demonstração da operação de uma assistência técnica. A sessão, os cadastros e as ordens ficam no AsyncStorage. No celular, os arquivos das fotos ficam no diretório local do aplicativo.

## Executar

Na pasta `mobile`:

```sh
npm ci
npm start
```

Abra em um dispositivo ou ambiente compatível com o SDK Expo do projeto. Para experimentar pelo navegador, rode `npm run web`. Para conferir o ícone do sistema e a abertura nativa, use um build completo do app. Para verificar o código, rode `npm run lint` e `npx tsc --noEmit`.

## Roteiro da apresentação

1. Use **Entrar na demonstração** e abra a OS **0398** para testar o carrossel com as fotos de exemplo em tela cheia. Abra a OS **0412** e veja o orçamento pela perspectiva do cliente. Configure o número em **Perfil → Editar assistência** para abrir a conversa pelo WhatsApp.
2. Cadastre um cliente e um equipamento em **Clientes**. Crie a OS e deixe o número em branco para usar a numeração automática. Abra o detalhe para registrar o diagnóstico, anexar fotos ou atualizar o status.
3. Para mostrar o cadastro da assistência, faça isso em uma instalação sem cadastro. O novo cadastro começa vazio. Para testar o primeiro acesso, gere um código em **Perfil → Equipe da assistência → Cadastrar funcionário**, encerre a sessão e use **Usar convite** no mesmo dispositivo ou navegador. O código vale 24 horas e pode ser utilizado uma vez.
4. Saia e volte a entrar com o e-mail e a senha para conferir a persistência.

Uma instalação guarda uma assistência cadastrada. O convite e a aprovação do orçamento são fluxos locais. A abertura da conversa pelo WhatsApp depende de internet. Use senhas e informações fictícias durante a apresentação.
