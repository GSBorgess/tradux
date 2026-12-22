import { z } from "zod";

export const codigoIdiomaSchema = z
  .string()
  .min(2)
  .max(8)
  .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/);

export const identificadorDispositivoSchema = z.uuid();

export const solicitacaoTraducaoSchema = z
  .object({
    texto: z.string().min(1).max(20_000),
    idiomaDestino: codigoIdiomaSchema,
  })
  .strict();

export const cotaSchema = z.object({
  limiteDiario: z.literal(20),
  traducoesConcluidas: z.number().int().min(0).max(20),
  restantes: z.number().int().min(0).max(20),
  renovaEm: z.iso.datetime({ offset: true }),
});

export const resultadoTraducaoSchema = z.object({
  textoOriginal: z.string(),
  textoTraduzido: z.string(),
  idiomaOrigemDetectado: codigoIdiomaSchema,
  idiomaDestino: codigoIdiomaSchema,
  cota: cotaSchema,
});

export const resultadoOcrTraducaoSchema = resultadoTraducaoSchema.extend({
  textoReconhecido: z.string(),
});

export const codigoErroSchema = z.enum([
  "REQUISICAO_INVALIDA",
  "COTA_ESGOTADA",
  "LIMITE_REQUISICOES",
  "NENHUM_TEXTO_DETECTADO",
  "IMAGEM_NAO_SUPORTADA",
  "CORPO_MAIOR_LIMITE",
  "TRADUCAO_INDISPONIVEL",
  "OCR_INDISPONIVEL",
  "ERRO_INTERNO",
]);

export const erroSchema = z.object({
  codigo: codigoErroSchema,
  mensagem: z.string(),
  idRequisicao: z.uuid(),
  renovaEm: z.iso.datetime({ offset: true }).optional(),
});

export type CodigoIdioma = z.infer<typeof codigoIdiomaSchema>;
export type IdentificadorDispositivo = z.infer<
  typeof identificadorDispositivoSchema
>;
export type SolicitacaoTraducao = z.infer<typeof solicitacaoTraducaoSchema>;
export type Cota = z.infer<typeof cotaSchema>;
export type ResultadoTraducao = z.infer<typeof resultadoTraducaoSchema>;
export type ResultadoOcrTraducao = z.infer<
  typeof resultadoOcrTraducaoSchema
>;
export type CodigoErro = z.infer<typeof codigoErroSchema>;
export type Erro = z.infer<typeof erroSchema>;
