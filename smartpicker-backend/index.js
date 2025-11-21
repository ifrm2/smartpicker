const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
const PORT = 3000;

//configurar ligacao com a BD
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'smartpicker_db',
    password: '',
    port: 5432,
});

app.get('/api/encomendas/pendentes', async (req, res) =>{
    try{
        const query = `
        SELECT e.id, e.hora_limite, e.tipo_encomenda, COUNT(i.id) as num_linhas
        FROM encomendas e
        LEFT JOIN itens_encomenda i ON e.id = i.encomenda_id
        WHERE e.status = 'pendente'
        GROUP BY e.id
        ORDER BY e.hora_limite ASC`;

        const resultado = await pool.query(query);
        res.json(resultado.rows);
    }catch(erro){
        console.error(erro);
        res.status(500).json({erro: "Erro ao ligar a base de dados"});
    }
})

app.listen(PORT, () =>{
    console.log(`SUCESSO smartpicker a correr em http://localhost:${PORT}`);
});