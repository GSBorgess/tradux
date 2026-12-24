import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { criarAplicacao, registrarEncerramentoSeguro } from "./app.js";
import { validarAmbiente } from "./plugins/environment.js";

const arquivoAmbiente = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(arquivoAmbiente)) {
  process.loadEnvFile(arquivoAmbiente);
}

const configuracao = validarAmbiente();
const app = criarAplicacao();
registrarEncerramentoSeguro(app);

try {
  await app.listen({ host: configuracao.HOST, port: configuracao.PORT });
} catch (erro: unknown) {
  app.log.error(
    { tipoErro: erro instanceof Error ? erro.name : "Erro desconhecido" },
    "Não foi possível iniciar a API.",
  );
  try {
    await app.close();
  } catch (erroEncerramento: unknown) {
    app.log.error(
      {
        tipoErro:
          erroEncerramento instanceof Error
            ? erroEncerramento.name
            : "Erro desconhecido",
      },
      "Falha ao encerrar a API após erro de inicialização.",
    );
  }
  process.exitCode = 1;
}
