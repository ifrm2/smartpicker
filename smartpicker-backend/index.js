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

app.post('/api/encomendas/:id/pausar', async(req, res) => {
    const idEncomenda = req.params.id;  

    try {
        const query = `
            UPDATE encomendas
            SET status = 'pendente' 
            WHERE id = $1`;

            await pool.query(query, [idEncomenda]);
            res.json({sucesso: true, mensagem: "Encomenda coloca em pausa"});
    } catch (erro) {
        console.error(erro);
        res.status(500).json({erro: "Erro ao colocar encomenda em pausa"});
    }
});

//Reclamar uma encomenda (Puxar)
app.post('/api/encomendas/:id/reclamar', async (req, res) =>{
    const idEncomenda = req.params.id;
    const idPicker = 1; // Ainda n existe picker por isso o id default e 1
    console.log("Recebi um pedido para reclamar a encomenda:", req.params.id); // <--- ADICIONA ESTE LOG

    try{
        //Logica "anti-race condition"
        const query = `
        UPDATE encomendas 
        SET status = 'em_progresso', picker_id = $1
        WHERE id = $2 AND status = 'pendente'`;

        const resultado = await pool.query(query, [idPicker, idEncomenda]);

        if(resultado.rowCount === 0){
            //se nenhuma linha foi afetada então alguem puxou antes
            return res.status(409).json({sucesso: false, mensagem: "Ups! Alguem ja puxou esta encomenda."});
        }
        //SUCESSO
        res.json({sucesso: true, mensgaem: "Encomenda reclamada com sucesso"});
    }catch (erro){
        console.error(erro);
        res.status(500).json({erro: "ERRO ao reclamar encomenda."});
    }
});

app.post('/api/encomendas/:id/terminar', async(req, res) => {
    const idEnc = req.params.id;
    const idPicker = 1;

    try{
        const query = `
        UPDATE encomendas 
        SET status = 'concluida' 
        WHERE id = $1 AND picker_id = $2`;

        await pool.query(query, [idEnc, idPicker]);
        res.json({sucesso: true, mensagem: "Encomenda conluida com sucesso! BOM TRABALHO PICKER: " + idPicker });
    } catch (erro){
        console.error(erro);
        res.status(500).json({erro: "Erro ao temrinarn encomenda"});
    }

});

//ver encomenda puxada
app.get('/api/encomendas/ativa', async (req, res) =>{
    const idPicker = 1; // continua deflault
    try{
        //Encomenda -> Itens -> Produtos -> Localizações
       const query = `
      SELECT 
        e.id as encomenda_id,
        p.nome, 
        p.ean, 
        i.quantidade, 
        l.corredor, 
        l.prateleira
      FROM encomendas e
      JOIN itens_encomenda i ON e.id = i.encomenda_id
      JOIN produtos p ON i.produto_id = p.id
      LEFT JOIN localizacoes l ON p.id = l.produto_id
      WHERE e.picker_id = $1 AND e.status = 'em_progresso'
      ORDER BY l.corredor ASC, l.prateleira ASC
    `;

        const resultado = await pool.query(query, [idPicker]);
        res.json(resultado.rows);
    }catch(erro){
        console.error(erro);
        res.status(500).json({erro: "Erro ao buscar lista de picking"});
    }
})


app.listen(PORT, () =>{
    console.log(`SUCESSO smartpicker a correr em http://localhost:${PORT}`);
});