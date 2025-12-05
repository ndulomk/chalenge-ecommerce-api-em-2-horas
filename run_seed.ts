import fs from 'node:fs';
import path from 'node:path';
import { db } from './src/config/database'; 
import process from 'node:process';

async function runSeed() {

  try {
    await db.connect();
    const userCheck = await db.query<{ id: string }>('SELECT id FROM usuarios LIMIT 1');
    
    if (userCheck.rowCount === 0) {
      console.error('ERRO: Nenhum usuário encontrado no banco de dados.');
      console.error('   O seed precisa de pelo menos um usuário cadastrado para vincular os produtos.');
      console.error('   Crie um usuário manualmente antes de rodar este script.');
      process.exit(1);
    }
    
    console.log(`Usuário vendedor detectado: ${userCheck.rows[0].id}`);
    const sqlPath = path.resolve(process.cwd(), 'seed.sql');
    
    if (!fs.existsSync(sqlPath)) {
        console.error(`Arquivo SQL não encontrado: ${sqlPath}`);
        console.error('Certifique-se de que o arquivo "seed_bicicletas.sql" está na raiz do projeto.');
        process.exit(1);
    }

    const sqlContent = fs.readFileSync(sqlPath, 'utf-8');

    await db.runMigration(sqlContent);
    console.log("tudo certo")
  } catch (error: any) {
    if (error.message.includes('UNIQUE constraint failed')) {
      console.warn('Aviso: Alguns registros já existiam e não foram duplicados (Constraint Error).');
    } else {
      console.error('Erro fatal ao rodar seed:', error);
    }
  } finally {
    await db.disconnect();
  }
}

runSeed();