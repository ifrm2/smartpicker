const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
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
        SELECT 
            e.tipo_encomenda, 
            MIN(e.hora_limite) as hora_limite, 
            COUNT(i.id) as num_linhas
        FROM encomendas e
        LEFT JOIN itens_encomenda i ON e.id = i.encomenda_id
        WHERE e.status = 'pendente'
        GROUP BY e.tipo_encomenda
        ORDER BY hora_limite ASC`;

        const resultado = await pool.query(query);
        res.json(resultado.rows);
    }catch(erro){
        console.error(erro);
        res.status(500).json({erro: "Erro ao ligar a base de dados"});
    }
})

app.post('/api/encomendas/:id/pausar', async(req, res) => {
    const id = req.params.id;  

    try {
        const query = `
            UPDATE encomendas
            SET status = 'em_pausa' 
            WHERE id = $1`;

            await pool.query(query, [id]);
            res.json({ sucesso: true, mensagem:`Encomenda ${id} colocado em pendente` });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({erro: "Erro ao colocar encomenda em pausa"});
    }
});

//Reclamar uma encomenda (Puxar)
app.post('/api/lotes/:tipo/reclamar', async (req, res) =>{
    //const idEncomenda = req.params.id;
    const tipoLote = req.params.tipo;
    const idPicker = 1; // Ainda n existe picker por isso o id default e 1
    const limiteLote = tipoLote === 'qcommerce' ? 1 : 4;

    console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);

    try{
        //console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);
        //checar se picker tem trbalaho
        const checkQ = `Select count(*) from encomendas where picker_id = $1 and status in ('em_progresso', 'em_pausa')`;
        const checkResult = await pool.query(checkQ, [idPicker]);

        console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);

        if(parseInt(checkResult.rows[0].count) > 0){
            return res.status(403).json({
                sucesso: false,
                mensagem: "erro o utilizador ja tem trbalaho!"
            });
        }

        //Logica "anti-race condition"
        const query = `
        UPDATE encomendas 
        SET status = 'em_progresso', picker_id = $1
        WHERE id in (
            Select id from encomendas 
            where tipo_encomenda = $2 and status = 'pendente'
            order by hora_limite asc nulls last
            limit $3
            for update skip locked
            )
            and status = 'pendente'
            returning id`;

        const resultado = await pool.query(query, [idPicker, tipoLote, limiteLote]);

        if(resultado.rowCount === 0){
            //se nenhuma linha foi afetada então alguem puxou antes
            return res.status(409).json({sucesso: false, mensagem: "Já nao ha missoes para este setor"});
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
    const idPicker = 1; 
    try{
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

app.get('/api/encomendas/minhas/:pickerId', async(req, res) =>{
    const idPicker = req.params.pickerId;
    try{
        const query = `
        SELECT tipo_encomenda, MIN(hora_limite) AS hora_limite, COUNT(id) AS total_caixas
        FROM encomendas 
        WHERE picker_id = $1 AND status IN ('em_progresso', 'em_pausa') 
        GROUP BY tipo_encomenda`;   

         const { rows } = await pool.query(query,[idPicker]);
         res.json(rows);

    }catch(erro){
        console.error(erro);
        res.status(500).json({erro: "erro ao carregar"});
    }
})

app.post('/api/lotes/:tipo/retomar', async(req, res) => {
    const tipoLote = req.params.tipo;
    const idPicker = 1;
    try{
        const query = `
        UPDATE encomendas 
        SET status = 'em_progresso' 
        WHERE picker_id = $1
            AND tipo_encomenda = $2
            AND status = 'em_pausa'
        RETURNING id`;
        
        const resultado = await pool.query(query, [idPicker, tipoLote]);

        if(resultado.rowCount === 0){
            return res.status(404).json({
                sucesso: false, 
                mensagem: 'Não existe nemnhum lote puxado'
            });
        }
        res.json({
                sucesso: true,
                mensagem: 'Lote retomado com sucesso!'
            });
    }catch(erro){
        console.error(erro);
        res.status(500).json({
            sucesso:false,
            mensagem: 'erro ao retomar o lote'
        });
    }
})

app.post('/api/pedidos-globais', async(req, res) => {
    const { nome_cliente, itens, canal, 
        permite_substituicao = false, data_entrega, 
        janela_entrega_id } = req.body;

        

        if(canal !== 'domicilio' && canal !== 'qcommerce'){
            return res.status(400).json({
                sucesso: false,
                mensagem: 'Canal Invalido'
            });
        }

        if(canal === 'domicilio' && (!data_entrega || !janela_entrega_id)){
            return res.status(400).json({
                sucesso: false,
                mensagem: 'data e janela de entrefa sao obrigatorios para domciilios'
            });
        }

        if(!nome_cliente || !Array.isArray(itens) || itens.length === 0){
            return res.status(400).json({
                sucesso: false,
                mensagem: 'nome do cliente ou itens invalidos'
            });
        }

        const temItemInvalido = itens.some(item => !item || !Number.isInteger(item.produto_id) 
                                            || item.produto_id <= 0 || !Number.isInteger(item.quant) 
                                            || item.quant <= 0
                                        );
        if(temItemInvalido){
            return res.status(400).json({
                sucesso: false,
                mensagem:'Cada item deve ter produto_id e quantidade como inteiros positivos'
            });
        }

                                
        if (typeof permite_substituicao !== 'boolean'){
            return res.status(400).json({
                sucesso: false,
                mensagem: 'A preferência de substituição deve ser verdadeira ou falsa'
            });
        }
        
        //const numProdDiferentes = new Set(itens.map(item => item.produto_id)).size;
        const produtoIds = [...new Set(itens.map(item => item.produto_id))];
        const numProdDiferentes = produtoIds.length;
        const prazoMin = Math.max(15, 10 + 2 * numProdDiferentes);
        let hora_limite = null;
        
        if(canal === 'qcommerce'){
            hora_limite = new Date(Date.now() + prazoMin * 60 * 1000);  
        }

    let client;

    try{
        client = await pool.connect();
        await client.query('BEGIN');

        const verificarProd= `select id from produtos where id = any($1::int[])`;
        const resvertificaprod = await client.query(verificarProd, [produtoIds]);

        if(resvertificaprod.rowCount !== produtoIds.length){
            await client.query('ROLLBACK');
            return res.status(400).json({
                sucesso:false,
                mensagem: 'Um ou mais produtos não existem'
            });
        }

        const pedidoQ = `
        INSERT INTO pedidos_globais (nome_cliente, 
                                    canal, 
                                    permite_subtituicao, 
                                    data_entrega, 
                                    janela_entrega_id, 
                                    hora_limite)
        VALUES ($1, $2, $3, $4, $5, $6) 
        RETURNING id;`

        const resPed = await client.query(pedidoQ, [nome_cliente, 
                                                  canal, 
                                                  permite_substituicao,
                                                  data_entrega ?? null, 
                                                  janela_entrega_id ?? null,
                                                  hora_limite
                                                ]);

        const pedidoGlobalID = resPed.rows[0].id;

        if(canal === 'qcommerce'){
            const missaoQCommerce = `
                INSERT INTO encomendas (tipo_encomenda, 
                                        status, 
                                        pedido_global_id,
                                        hora_limite)
                VALUES ('qcommerce', 'pendente', $1, $2)
                RETURNING id;
            `;

            const resMissaoQCommerce = await client.query(missaoQCommerce, [pedidoGlobalID, hora_limite]);
            const missaoID = resMissaoQCommerce.rows[0].id;

            for(let item of itens){
                const itemQ = `INSERT INTO itens_encomenda (encomenda_id, produto_id, quantidade)
                                VALUES ($1, $2, $3)`;
                await client.query(itemQ, [missaoID, item.produto_id, item.quant]);
            }
            await client.query('COMMIT');
            return res.status(201).json({
                sucesso: true,
                mensagem: 'foi criado um pedido no canal qcommerce',
                pedido_id: pedidoGlobalID,
                hora_limite
            });
        }

        let missaoporsetor = {};

        for(let item of itens){
            const resProduto = await client.query('SELECT setor FROM produtos WHERE id = $1', [item.produto_id]);
            const setor = resProduto.rows[0].setor;

            if(!missaoporsetor[setor]){
                missaoporsetor[setor] = [];
            
            }
            missaoporsetor[setor].push(item);
        }
        for(const [setor, listaProd] of Object.entries(missaoporsetor)){
            const missonQ = `INSERT INTO encomendas (tipo_encomenda, status, pedido_global_id, hora_limite)
                            VALUES ($1, 'aguarda_rota', $2, NULL) RETURNING id`;

            const resMissao = await client.query(missonQ, [setor, pedidoGlobalID]);
            const missoaID = resMissao.rows[0].id;

            for(let prod of listaProd){
                await client.query('INSERT INTO itens_encomenda (encomenda_id, produto_id, quantidade) VALUES ($1, $2, $3)', 
                    [missoaID, prod.produto_id, prod.quant]);
            }
        }
        await client.query('COMMIT');
        res.json({
            sucesso: true,
            mensagem: `pedido de ${nome_cliente} processado! Criadas missoes para: ${Object.keys(missaoporsetor).join(' , ')}`
        });

    }catch(erro){
        if(client){
            await client.query('ROLLBACK');
        }
        console.error("Errp ao processar pedido: ", erro);
        res.status(500).json({erro: "erro interno no servidor"});
    }
    finally{
        if(client){
            client.release();
        }
    }
});

app.listen(PORT, () =>{
    console.log(`SUCESSO smartpicker a correr em http://localhost:${PORT}`);
});