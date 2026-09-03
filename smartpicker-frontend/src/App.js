import logo from './logo.svg';
import './App.css';
import { useEffect, useState } from 'react';
import { FaArrowLeft } from 'react-icons/fa';

function App() {
  const [encomendas, setEncomendas] = useState([]);
  const [itensPicking, setItensPicking] = useState([]); // Lista de produtos para apanhar
  const [modoPicking, setModoPicking] = useState(false); // Controla qual ecra é mostrado
  const [itensChecked, setItensChecked] = useState([]);  // vai guardar o indice das linhas q ja foram apanhadas
  const [minhasEncomendas, setMinhasEncomendas] = useState([]);

  //carregar pendentes
  const carregarPendentes = () =>{
    fetch('http://localhost:3000/api/encomendas/pendentes')
    .then(res => res.json())
    .then(dados => setEncomendas(dados))
    .catch(erro => console.error(erro));
  };

  //lidar com o checks 
  const checkboxChecked = (index) =>{
    if(itensChecked.includes(index)){
      setItensChecked(itensChecked.filter(i => i !== index));
    }else {
      setItensChecked([...itensChecked, index]);
    }
  };

  //verificar se ja tenho trabalho (corre ao iniciar)
  const verificarTrabalhoAtual = () =>{
    fetch('http://localhost:3000/api/encomendas/ativa')
    .then(res => res.json())
    .then(dados => {
      console.log("🕵️ Dados recebidos do Back-End:", dados); // Vai imprimir na consola
      
      if(dados.length > 0){
        setItensPicking(dados);
        setModoPicking(true);
      } else {
        //alert("⚠️ O Back-End diz que tens encomendas, mas que elas não têm produtos válidos lá dentro!");
        setModoPicking(false);
        carregarEncomendas();
      }
    })
    .catch(erro => console.error("❌ Erro no fetch:", erro));
  }

  //funcção para carregar a lista
  const carregarEncomendas = () => {
    fetch(`http://localhost:3000/api/encomendas/pendentes`)
    .then(res => res.json())
    .then(dados => setEncomendas(dados))
    .catch(erro => console.error(erro));
  };

 const pausarLote = async () => {
    // 1. Descobrir os IDs das encomendas que estão abertas no ecrã de picking
    const idsParaPausar = [...new Set(itensPicking.map(item => item.encomenda_id))];

    try {
      // 2. Avisar o Back-End para colocar TODAS as encomendas do Lote em 'pendente'
      for (const id of idsParaPausar) {
        await fetch(`http://localhost:3000/api/encomendas/${id}/pausar`, {
          method: 'POST'
        });
      }

      // 3. A MAGIA VISUAL: Dizer ao React para voltar ao Dashboard
      setModoPicking(false); // Esconde o ecrã verde
      setItensPicking([]);   // Limpa a lista atual

      // 4. Mandar as tabelas do Dashboard irem buscar os dados novos e limpos
      carregarEncomendas();
      carregarMinhasEncomendas();

    } catch (erro) {
      console.error("Erro ao pausar o lote: ", erro);
      alert("Houve um erro ao tentar pausar as encomendas.");
    }
  };
const terminarLoteCompleto = async () => {
    // 1. O React olha para a tabela e descobre todos os IDs únicos que lá estão (ex: [1, 2, 3])
    const todosIdsDoLote = [...new Set(itensPicking.map(item => item.encomenda_id))];

    try {
      // 2. O Loop Mágico: Vai ao Back-End fechar CADA UMA das encomendas da lista
      for (const id of todosIdsDoLote) {
        console.log(`A fechar a encomenda #${id}...`);
        await fetch(`http://localhost:3000/api/encomendas/${id}/terminar`, {
          method: 'POST'
        });
      }

      // 3. Só quando TODAS estiverem fechadas é que dá o alerta
      alert("✅ Excelente! Todas as encomendas deste lote foram terminadas.");

      // 4. O tal "Soft Refresh" que falámos há pouco! 
      // Fecha o ecrã verde e atualiza as tabelas do Dashboard automaticamente.
      setModoPicking(false);
      setItensPicking([]);
      setItensChecked([]);
      
      carregarEncomendas(); 
      carregarMinhasEncomendas();

    } catch (erros) {
      console.error("Erro ao terminar o lote: ", erros);
      alert("Atenção: Houve um erro ao tentar terminar as encomendas.");
    }
  };
  const carregarMinhasEncomendas = () =>{
    const myId = 1;

    fetch(`http://localhost:3000/api/encomendas/minhas/${myId}`)
      .then(res => res.json())
      .then(dados => setMinhasEncomendas(dados))
      .catch(erro => console.error(erro));
  }

  useEffect(() => {
    //carregarEncomendas();
    verificarTrabalhoAtual();
    carregarMinhasEncomendas();
  }, []);


  /*const iniciarLote = async (tipo_encomenda) =>{
    try{
      const resposta = await fetch(`http://localhost:3000/api/lotes/${tipo_encomenda}/iniciar`, 
        {method:'POST'}
      );

      const dados = await resposta.json();
      if(!resposta.ok){
        alert(dados.mensagem);
        return;
      }
    }catch(erro){

    }
  }

  const retomarLote = async (tipo_encomenda) =>{
    try{
        const resposta = await fetch(
          `http://localhost:3000/api/lotes/${tipo_encomenda}/retomar`,
          {method: 'POST'} 
        );
        const dados = await resposta.json();
        if(!resposta.ok){
          alert(dados.mensagem);
          return;
        }
        verificarTrabalhoAtual();
        carregarMinhasEncomendas();
    }catch(erro){
        console.error('Erro ao retomar lote: ', erro);
        alert('Noa foi possivel remtoar');
    }
  }*/

  const executarAcaoLote = async (tipo_encomenda, acao) =>{
    try{
        const resposta = await fetch(
          `http://localhost:3000/api/lotes/${tipo_encomenda}/${acao}`,
          {method: 'POST'} 
        );
        const dados = await resposta.json();
        if(!resposta.ok){
          alert(dados.mensagem);
          return;
        }
        verificarTrabalhoAtual();
        carregarMinhasEncomendas();
    }catch(erro){
        console.error('Erro ao retomar lote: ', erro);
        alert('Noa foi possivel remtoar');
    }
  }
  
  //funcao clicar botao
  const puxarEncomenda = (tipo_encomenda) =>{
    fetch(`http://localhost:3000/api/lotes/${tipo_encomenda}/reclamar`, {
      method: `POST`, //é um post, nao é get
      headers: {
        'Content-Type': 'application/json'
      }
    })
    .then(res => res.json())
    .then(resposta =>{
      if(resposta.sucesso){
        //alert("✅" + resposta.mensagem);
        carregarEncomendas(); // atualiza a lista para remocer a q foi puxada
        verificarTrabalhoAtual();
      }else{
        alert("❌" + resposta.mensagem);
        carregarEncomendas();
      }
    })
    .catch(erro => console.error("Erro no pedido: ", erro));
  };



  return (
    <div style = {{padding: '20px', fontFamily: 'Arial'}}>

      {/*<h1>Smartpicker - Pendentes</h1>*/}
      {/*Ecra 1: Picking (lista de proudotos)*/}
      {modoPicking ? (
        <div>
          <h1 style={{color: '#28a745'}}> 🛒 Em Picking (encomenda#{itensPicking[0]?.encomenda_id})</h1>
          <button 
            style={{border: 'none',
                  backgroundColor: '#ffc107',
                  marginBottom: '10px',   
                  justifyContent: 'center',
                  cursor: 'pointer'
              }}
              onClick={() => pausarLote()}>
              <FaArrowLeft size={24}/>
              </button>
          <table border="1" style={{width: '100%', borderCollapse: 'collapse'}}>
            <thead>
            <tr style={{backgroundColor: 'e88g5e9'}}>
              <th style={{padding: '10px'}}>Encomenda</th>
              <th style={{padding: '10px'}}>Local</th>
              <th style={{padding: '10px'}}>Produto</th>
              <th style={{padding: '10px'}}>Qtd</th>
              <th style={{padding: '10px'}}>Check</th>
            </tr>
            </thead>
          <tbody>
            {itensPicking.map((item, i) => (
              <tr key = {i} style={{textAlign:'center', fontSize:'18px'}}>
                <td style={{padding: '15px', fontWeight:'bold'}}>{item.encomenda_id}</td>
                <td style={{padding: '15px', fontWeight:'bold'}}>{item.corredor}-{item.prateleira}</td>
                <td style={{padding:'15px'}}>{item.nome}<br/><small style={{color:'gray'}}>{item.ean}</small></td>
                <td style={{padding:'15px', fontWeight:'bold'}}>{item.quantidade}</td>
                <td style={{padding: '15px'}}>
                    <input type="checkbox" 
                            style = {{transform: "scale(1.5)", cursor: "pointer"}}
                            checked = {itensChecked.includes(i)} 
                            onClick={() => checkboxChecked(i)}/>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button style={{marginTop: '20px', padding:'15px', width:'100%', 
              backgroundColor: (itensChecked.length === itensPicking.length && itensPicking.length > 0) ? '#28a745' : '#6c757d', 
              color:'white', border:'none', fontSize:'16px',
              cursor: (itensChecked.length === itensPicking.length) ? 'pointer' : 'not-allowed',
              opacity: (itensChecked.length === itensPicking.length) ? 1 : 0.6
            }}
              disabled = {itensChecked.length !== itensPicking.length}
              onClick={() => terminarLoteCompleto()}>Terminar lista de picking</button>
        </div>
      ):(
    <div>
      <h1>Dashboard - Pendentes</h1>
      {encomendas.length === 0 ? (
        <p>Não ha nada para ver aqui</p>):(
        <table border = "1" style = {{width: '100%', borderCollapse: 'collapse'}}>
          <thead>
            <tr style = {{backgroundColor: '#eee'}}>
              <th style={{padding: '10px'}}>Hora</th>
              <th style={{padding: '10px'}}>Tipo</th>
              <th style={{padding: '10px'}}>Linhas</th>
              <th style={{padding: '10px'}}>Ação</th>
            </tr>  
          </thead> 
          <tbody>
            {encomendas.map((enc) =>(
              <tr key={enc.tipo_encomenda} style={{textAlign: 'center'}}>
                <td style={{padding: '10px'}}>
                  {new Date(enc.hora_limite).toLocaleDateString([], {hour: '2-digit', minute: '2-digit'})}
                </td>
                <td style={{padding: '10px' }}>{enc.tipo_encomenda}</td>
                <td style={{padding: '10px' }}>{enc.num_linhas}</td>
                <td style={{padding: '10px'}}>{/*O botao agr chama a função real*/}
                  <button
                    style={{padding: '5px 10px', backgroundColor: '#28a745', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px'}}
                    onClick={() => puxarEncomenda(enc.tipo_encomenda)}
                    disabled={minhasEncomendas.length > 0}
                    >Puxar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>Puxados pelo user</h2>
      { minhasEncomendas.length === 0 ? (
        <p>nao ha encomendas puxadas por este user</p>
      ):(
        <table border = "1" style = {{width: '100%', borderCollapse: 'collapse'}}>
          <thead>
            <tr style={{backgroundColor: '#fff3cd'}}>
              <th style={{padding: '10px'}}>Hora</th>
              <th style={{padding: '10px'}}>Tipo</th>
              <th style={{padding: '10px'}}>Ação</th>
            </tr>
          </thead>
          <tbody>
            {minhasEncomendas.map((enc) =>(
              <tr key={`${enc.tipo_encomenda}-${enc.status}`} style={{textAlign: 'center'}}>
                <td style={{padding: '10px'}}>
                  {new Date(enc.hora_limite).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                </td>
                <td style={{padding: '40px'}}>{enc.tipo_encomenda}</td>
                <td style={{padding: '10px'}}>
                  <button
                    style={{padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px'}}
                    onClick={() => executarAcaoLote(enc.tipo_encomenda, enc.status === 'atribuida'? "iniciar" : "retomar")}
                  > 
                    {enc.status === 'atribuida'? "iniciar" : "retomar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

    </div>
      )}
    </div>
  );
}

export default App;
