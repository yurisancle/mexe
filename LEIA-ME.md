# Mexe — como colocar no ar

O jogo é um site. Cada pessoa abre o link no Chrome do próprio celular e joga dali.
Tudo de graça: o site fica no GitHub Pages e as jogadas passam pelo Firebase.

## 1. Criar o banco de dados no Firebase (uns 10 minutos, uma vez só)

1. Entre em https://console.firebase.google.com com sua conta Google.
2. **Criar projeto** → dê um nome (ex.: `mexe-familia`) → pode desligar o Google Analytics → Criar.
3. No menu da esquerda: **Criação → Realtime Database → Criar banco de dados**.
   - Local: Estados Unidos (us-central1).
   - Modo: **bloqueado**. Depois clique na aba **Regras**, apague tudo, cole isto e clique em **Publicar**:

   ```json
   {
     "rules": {
       "salas": {
         "$codigo": { ".read": true, ".write": true }
       }
     }
   }
   ```

4. Volte à página inicial do projeto (ícone de casinha) → clique no ícone **</>** (Web) para registrar um app.
   Dê um nome (ex.: `mexe`), **não** marque Firebase Hosting, e clique em Registrar.
5. Vai aparecer um bloco `const firebaseConfig = { ... }`. Copie os valores para o arquivo `config.js`,
   tirando as barras `//` do começo das linhas. Precisa ter pelo menos o `databaseURL`
   (é o endereço mostrado no topo da página do Realtime Database).

Enquanto o `config.js` estiver vazio, o jogo roda em **modo de teste local**: dá para abrir
várias abas no mesmo navegador e jogar entre elas, mas não entre celulares.

## 2. Publicar o site no GitHub Pages

1. Crie uma conta em https://github.com (se não tiver).
2. **New repository** → nome `mexe` → Public → Create repository.
3. Clique em **uploading an existing file** e arraste todos os arquivos desta pasta
   (index.html, config.js já preenchido, mexe-engine.js, sync.js, sw.js, manifest.webmanifest e os ícones). Commit.
4. No repositório: **Settings → Pages** → em *Branch* escolha `main` e `/ (root)` → Save.
5. Em 1 ou 2 minutos o endereço aparece ali, algo como `https://SEU-USUARIO.github.io/mexe/`.

## 3. Jogar

1. Mande o link no WhatsApp. Cada pessoa abre no **Chrome** e, no menu ⋮, toca em
   **Adicionar à tela inicial** (ou **Instalar app**). Fica um ícone igual a um app.
2. Uma pessoa toca em **Criar sala** e recebe um código de 4 letras.
3. As outras digitam o código e tocam em **Entrar** (ou abrem o link da sala, botão *Copiar link da sala*).
4. Quem criou a sala toca em **Começar partida**. O app sorteia quem começa.

Cada um vê só as próprias cartas e a mesa inteira. Na sua vez você mexe na mesa à vontade;
os outros só veem o resultado quando você **confirma a jogada**.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `index.html` | As telas do jogo |
| `mexe-engine.js` | As regras (baralho, validação de trincas e sequências, vez) |
| `mexe-engine.test.js` | Testes das regras (`node --test`) |
| `sync.js` | Liga os celulares pelo Firebase, ou abas no modo de teste |
| `config.js` | Configuração do seu Firebase |
| `sw.js`, `manifest.webmanifest`, ícones | O que faz o site virar "app" na tela inicial |

## Observação

As regras do Firebase acima deixam qualquer pessoa com o código ler e mexer na sala.
Para jogar em família isso basta. Quem souber usar as ferramentas de desenvolvedor do
navegador conseguiria espiar as cartas dos outros.
