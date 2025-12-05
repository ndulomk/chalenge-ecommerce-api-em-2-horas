import { z } from "zod";

export const createUsuarioSchema = z.object({
  username: z.string().min(3, "Username deve ter pelo menos 3 caracteres"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  nome: z.string().min(1, "Nome é obrigatório"),
  avatarUrl: z.string().optional().nullable(),
  tipo: z.string().default("cliente"),
  role: z.string().optional().nullable(),
});

export const updateUsuarioSchema = createUsuarioSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Deve fornecer pelo menos um campo para atualizar.",
  });

export type TCreateUsuarioInput = z.infer<typeof createUsuarioSchema>;
export type TUpdateUsuarioInput = z.infer<typeof updateUsuarioSchema>;