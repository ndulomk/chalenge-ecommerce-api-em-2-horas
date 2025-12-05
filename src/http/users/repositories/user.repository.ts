import { randomUUID } from "node:crypto";
import { TCreateUsuarioInput, TUpdateUsuarioInput } from "../schemas/user.schema.js";
import { UsuarioRepository, TUsuarioResponse, TUsuarioQueryRequest, TUsuarioDbRow } from "../types/user.types.js";
import { MapUsuarioRow } from "../models/user.model.js";
import db from "@/config/database.js";
export const createUsuarioRepository = (): UsuarioRepository => {

  const initTable = async () => {
    const sql = `
      CREATE TABLE IF NOT EXISTS usuarios (
        id TEXT PRIMARY KEY,
        username TEXT, 
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        nome TEXT,
        avatar_url TEXT,
        tipo TEXT DEFAULT 'cliente', 
        role TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `;
    await db.runMigration(sql);
  };
  initTable().catch(console.error);

  const repo: UsuarioRepository = {
    create: async (data: TCreateUsuarioInput): Promise<string> => {
      const id = randomUUID();
      const sql = `
        INSERT INTO usuarios
          (id, username, email, password, nome, avatar_url, tipo, role)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING id
      `;
      const values = [
        id,
        data.username,
        data.email,
        data.password,
        data.nome,
        data.avatarUrl || null,
        data.tipo,
        data.role || null
      ];
      const result = await db.query<{ id: string }>(sql, values);
      if (!result.rows.length) {
        throw new Error("Insert failed: no ID returned");
      }
      const row = result.rows[0]!;
      return String(row.id);
    },

    findById: async (id: string): Promise<TUsuarioResponse | null> => {
      const sql = `SELECT * FROM usuarios WHERE id = ?`;
      const result = await db.query<TUsuarioDbRow>(sql, [id]);
      return result.rows[0] ? MapUsuarioRow(result.rows[0]) : null;
    },

    findByEmail: async (email: string): Promise<TUsuarioResponse | null> => {
      const sql = `SELECT * FROM usuarios WHERE email = ?`;
      const result = await db.query<TUsuarioDbRow>(sql, [email]);
      return result.rows[0] ? MapUsuarioRow(result.rows[0]) : null;
    },

    findByUsername: async (username: string): Promise<TUsuarioResponse | null> => {
      const sql = `SELECT * FROM usuarios WHERE username = ?`;
      const result = await db.query<TUsuarioDbRow>(sql, [username]);
      return result.rows[0] ? MapUsuarioRow(result.rows[0]) : null;
    },

    findByEmailWithPassword: async (email: string): Promise<TUsuarioDbRow & { password: string } | null> => {
      const sql = `SELECT * FROM usuarios WHERE email = ?`;
      const result = await db.query<TUsuarioDbRow>(sql, [email]);
      return result.rows[0] || null;
    },

    updateLastLogin: async (id: string): Promise<void> => {
        await db.query(
            `UPDATE usuarios SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [id]
        );
    },

    getAll: async ({
      page = 1,
      limit = 10,
      search,
      email,
      role,
    }: TUsuarioQueryRequest): Promise<{ data: TUsuarioResponse[]; total: number }> => {
      const offset = (page - 1) * limit;
      const conditions: string[] = ["1=1"]; 
      const params: (string)[] = [];

      if (email) {
        conditions.push(`email = ?`);
        params.push(email);
      }
      if (role) {
        conditions.push(`role = ?`);
        params.push(role);
      }
      if (search) {
        conditions.push(`(username LIKE ? OR nome LIKE ? OR email LIKE ?)`);
        const searchLike = `%${search}%`;
        params.push(searchLike, searchLike, searchLike);
      }

      const whereClause = conditions.join(" AND ");
      
      const dataSql = `
        SELECT * FROM usuarios
        WHERE ${whereClause}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `;
      
      const countSql = `SELECT COUNT(*) as total FROM usuarios WHERE ${whereClause}`;

      const dataResult = await db.query<TUsuarioDbRow>(dataSql, [...params, limit, offset]);
      
      const countResult = await db.query<{ total: number }>(countSql, params);

      const data = dataResult.rows.map(MapUsuarioRow);
      const total = countResult.rows[0]?.total || 0;

      return { data, total };
    },

    update: async ({ id, data }: { id: string; data: TUpdateUsuarioInput }): Promise<TUsuarioResponse | null> => {
      const existing = await repo.findById(id);
      if (!existing) return null;

      const fieldMapping: Record<string, string> = {
        username: "username",
        email: "email",
        password: "password",
        nome: "nome",
        avatarUrl: "avatar_url",
        tipo: "tipo",
        role: "role",
      };

      const sets: string[] = [];
      const values: (string | null)[] = [];

      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined && fieldMapping[key]) {
          sets.push(`${fieldMapping[key]} = ?`);
          values.push(value);
        }
      }

      if (sets.length === 0) return existing;

      sets.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id); 

      const sql = `
        UPDATE usuarios
        SET ${sets.join(", ")}
        WHERE id = ?
        RETURNING *
      `;

      const result = await db.query<TUsuarioDbRow>(sql, values);
      return result.rows[0] ? MapUsuarioRow(result.rows[0]) : null;
    },

    delete: async (id: string): Promise<void> => {
      await db.query(`DELETE FROM usuarios WHERE id = ?`, [id]);
    },
  };

  return repo;
};