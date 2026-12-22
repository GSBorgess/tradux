import { z } from "zod";

const ambienteApiSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DATABASE_URL: z
    .url()
    .refine(
      (value) => ["postgres:", "postgresql:"].includes(new URL(value).protocol),
      "deve usar o protocolo PostgreSQL",
    ),
  DEVICE_HMAC_SECRET: z.string().min(32),
  DEEPL_AUTH_KEY: z.string().min(1),
  DEEPL_API_URL: z
    .url()
    .refine((value) => new URL(value).protocol === "https:", "deve usar HTTPS"),
});

export type AmbienteApi = z.infer<typeof ambienteApiSchema>;

export function validarAmbiente(
  ambiente: NodeJS.ProcessEnv = process.env,
): AmbienteApi {
  const resultado = ambienteApiSchema.safeParse(ambiente);

  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((problema) => `${problema.path.join(".")}: ${problema.message}`)
      .join("; ");
    throw new Error(`Configuração de ambiente inválida: ${problemas}`);
  }

  return resultado.data;
}
