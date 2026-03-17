import logo from './logo.svg';
import './App.css';
import { useEffect, useState } from 'react';
import { FaArrowLeft } from 'react-icons/fa';

function App() {
  const [encomendas, setEncomendas] = useState([]);
  const [itensPicking, setItensPicking] = useState([]); // Lista de produtos para apanhar
  const [modoPicking, setModoPicking] = useState(false); // Controla qual ecra é mostrado
  const [itensChecked, setItensChecked] = useState([]);  // vai guardar o indice das linhas q ja foram apanhadas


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
    .then(res=>res.json())
    .then(dados => {
      if(dados.length > 0){
        setItensPicking(dados);
        setModoPicking(true);
      } else {
        setModoPicking(false);
        carregarEncomendas();
      }
    })
  }

  //funcção para carregar a lista
  const carregarEncomendas = () => {
    fetch(`http://localhost:3000/api/encomendas/pendentes`)
    .then(res => res.json())
    .then(dados => setEncomendas(dados))
    .catch(erro => console.error(erro));
  };
  const pausarEncomenda = () => {
    const idEncomenda = itensPicking[0]?.encomenda_id;
    if(!idEncomenda) return;

    fetch(`http://localhost:3000/api/encomendas/${idEncomenda}/pausar`, 
      {method: `POST`})
        .then(res => res.json())
        .then(resposta => {
          if(resposta.sucesso){

            setItensPicking([]);
            setModoPicking(false);
            carregarEncomendas();
          }
        }).catch(erro => console.error("erro ao pausar pedido: ", erro));
  } ;
  const terminarEncomenda = () =>{
    const idEncomenda = itensPicking[0]?.encomenda_id;
    if(!idEncomenda) return;

    fetch(`http://localhost:3000/api/encomendas/${idEncomenda}/terminar`, {
      method: `POST`
    }).then(res => res.json())
      .then(resposta => {
        if(resposta.sucesso){
          alert("conseguiiii" + resposta.mensagem);
          setItensPicking([]);
          setItensChecked([]);
          setModoPicking(false);
          carregarEncomendas();
        }else {
          alert("Nao consegui. Algum erro aconteceu ao temrianr encomenda!");
        }
      })
      .catch(erros => console.error("Erro no pedido: ", erros));
  };

  useEffect(() => {
    //carregarEncomendas();
    verificarTrabalhoAtual();
  }, []);

  //funcao clicar botao
  const puxarEncomenda = (id) =>{
    fetch(`http://localhost:3000/api/encomendas/${id}/reclamar`, {
      method: `POST`, //é um post, nao é get
    })
    .then(res => res.json())
    .then(resposta =>{
      if(resposta.sucesso){
        //alert("✅" + resposta.mensagem);
        //carregarEncomendas(); // atualiza a lista para remocer a q foi puxada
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
                  justifyContent: 'center'
              }}
              onClick={() => pausarEncomenda()}>
              <FaArrowLeft size={24}/>
              </button>
          <table border="1" style={{width: '100%', borderCollapse: 'collapse'}}>
            <thead>
            <tr style={{backgroundColor: 'e88g5e9'}}>
              <th style={{padding: '10px'}}>Local</th>
              <th style={{padding: '10px'}}>Produto</th>
              <th style={{padding: '10px'}}>Qtd</th>
              <th style={{padding: '10px'}}>Check</th>
            </tr>
            </thead>
          <tbody>
            {itensPicking.map((item, i) => (
              <tr key = {i} style={{textAlign:'center', fontSize:'18px'}}>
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
              onClick={() => terminarEncomenda()}>Terminar Encomenda</button>
        </div>
      ):(
    <div>
      <h1>Dashboard - Pendentes</h1>
      {encomendas.length === 0 ? (
        <p>Tudo limpo! GOOD JOB!!</p>):(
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
              <tr key={enc.id} style={{textAlign: 'center'}}>
                <td style={{padding: '10px'}}>
                  {new Date(enc.hora_limite).toLocaleDateString([], {hour: '2-digit', minute: '2-digit'})}
                </td>
                <td style={{padding: '10px' }}>{enc.tipo_encomenda}</td>
                <td style={{padding: '10px' }}>{enc.num_linhas}</td>
                <td style={{padding: '10px'}}>{/*O botao agr chama a função real*/}
                  <button
                    style={{padding: '5px 10px', backgroundColor: '#28a745', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px'}}
                    onClick={() => puxarEncomenda(enc.id)}
                    >Puxar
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
