# Compilando para Windows

Este guia explica como criar o instalador Windows (arquivo .exe) para a aplicação **Aluguel Notas**.

## Pré-requisitos

Você precisará de uma máquina Windows (ou uma Máquina Virtual) com o seguinte instalado:

1.  **Node.js**: Versão LTS (v18 ou v20 recomendada). Baixe em [nodejs.org](https://nodejs.org/).
2.  **Git**: Para clonar o repositório. Baixe em [git-scm.com](https://git-scm.com/).

## Passos para Criar o Instalador

1.  **Abra o PowerShell ou Prompt de Comando** (de preferência como Administrador).

2.  **Clone o repositório** (se ainda não o fez):
    ```powershell
    git clone <url-do-repositorio>
    cd ternosProject
    ```
    *Alternativamente, copie a pasta do projeto da sua máquina Linux para o Windows.*

3.  **Instale as dependências**:
    ```powershell
    npm install
    ```
    *Isso é crucial pois compila as dependências nativas (como o banco de dados) especificamente para Windows.*

4.  **Execute o comando de build**:
    ```powershell
    npm run build:win
    ```

## Onde está o arquivo?

Quando o processo terminar com sucesso, você encontrará o instalador na pasta `dist`:

-   `dist/Aluguel Notas Setup 1.0.0.exe` (o nome pode variar levemente)

Basta dar dois cliques nesse arquivo para instalar o programa.

## Problemas Comuns

-   **Erros com `better-sqlite3`**: Se houver erros relacionados ao banco de dados, certifique-se de ter as ferramentas de build do Windows instaladas. Você pode instalar via npm (como Administrador):
    ```powershell
    npm install --global --production windows-build-tools
    ```

