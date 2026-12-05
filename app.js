let pontosCache = [];
let categoriasCache = [];
let roteiroIds = JSON.parse(localStorage.getItem("turismo_roteiro") || "[]");
const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80";

document.addEventListener("DOMContentLoaded", () => {
  atualizarEstadoAuth();
  atualizarBadgeRoteiro();
  carregarDadosIniciais();
  configurarEventos();
});

function mostrarToast(mensagem) {
  const toast = document.getElementById("toast");
  toast.textContent = mensagem;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3400);
}

function formatarTempo(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function obterCategoriasDoPonto(p) {
  const raw = p.categorias || p.idCategoria || [];
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item === "object" && item !== null) {
      return {
        id: item.idCategoria ?? item.id,
        nome: item.nome ?? item.nomeCategoria ?? ""
      };
    }
    const encontrada = categoriasCache.find((c) => String(c.id) === String(item));
    return {
      id: item,
      nome: encontrada ? encontrada.nome : `Categoria #${item}`
    };
  });
}

function atualizarEstadoAuth() {
  const token = ApiService.getToken();
  const email = localStorage.getItem("turismo_email");
  const btnAbrirLogin = document.getElementById("btnAbrirLogin");
  const userBadge = document.getElementById("userBadge");
  const btnNavAdmin = document.getElementById("btnNavAdmin");

  if (token) {
    btnAbrirLogin.classList.add("hidden");
    userBadge.classList.remove("hidden");
    btnNavAdmin.classList.remove("hidden");
    document.getElementById("userEmailDisplay").textContent = email || "Admin";
    carregarUsuariosAdmin();
  } else {
    btnAbrirLogin.classList.remove("hidden");
    userBadge.classList.add("hidden");
    btnNavAdmin.classList.add("hidden");
    alternarVisao("publica");
  }
}

function alternarVisao(visao) {
  const views = {
    publica: document.getElementById("viewPublica"),
    roteiro: document.getElementById("viewRoteiro"),
    admin: document.getElementById("viewAdmin")
  };
  const btns = {
    publica: document.getElementById("btnNavExplorar"),
    roteiro: document.getElementById("btnNavRoteiro"),
    admin: document.getElementById("btnNavAdmin")
  };

  Object.keys(views).forEach((k) => {
    views[k].classList.toggle("hidden", k !== visao);
    btns[k].classList.toggle("active", k === visao);
  });

  if (visao === "roteiro") renderizarRoteiro();
}

async function carregarDadosIniciais() {
  try {
    const [categorias, pontos] = await Promise.all([
      ApiService.listarCategorias(),
      ApiService.listarPontos()
    ]);
    categoriasCache = Array.isArray(categorias) ? categorias : [];
    pontosCache = Array.isArray(pontos) ? pontos : [];

    atualizarEstatisticas();
    renderizarCategoriasUI();
    aplicarFiltrosEOrdenacao();
    renderizarTabelaAdminPontos();
    renderizarTabelaAdminCategorias();
    document.getElementById("loadingPublico").classList.add("hidden");
  } catch (err) {
    console.error("Erro ao carregar dados iniciais:", err);
    document.getElementById("loadingPublico").innerHTML = `
      <div class="empty-state">
        <h4>⚠️ API Offline ou Inacessível</h4>
        <p>Não foi possível conectar em <strong>http://localhost:5000</strong>. Inicie o projeto no Visual Studio e atualize a página.</p>
      </div>`;
  }
}

function atualizarEstatisticas() {
  const cidadesUnicas = new Set(
    pontosCache
      .map((p) => (p.cidade || "").trim().toLowerCase())
      .filter(Boolean)
  );
  document.getElementById("statTotalPontos").textContent = pontosCache.length;
  document.getElementById("statTotalCidades").textContent = cidadesUnicas.size;
  document.getElementById("statTotalCategorias").textContent = categoriasCache.length;

  document.getElementById("kpiPontos").textContent = pontosCache.length;
  document.getElementById("kpiCategorias").textContent = categoriasCache.length;
  const media = pontosCache.length
    ? Math.round(pontosCache.reduce((acc, p) => acc + Number(p.tempoVisita || 0), 0) / pontosCache.length)
    : 0;
  document.getElementById("kpiTempoMedio").textContent = `${media} min`;
}

function renderizarCategoriasUI() {
  const selectFiltro = document.getElementById("selectFiltroCategoria");
  const checkboxContainer = document.getElementById("checkboxCategorias");
  const chipsContainer = document.getElementById("chipsCategorias");

  selectFiltro.innerHTML = `<option value="">Todas as categorias</option>`;
  checkboxContainer.innerHTML = "";
  chipsContainer.innerHTML = `<button class="chip active" data-cat="">🌍 Todos os Destinos</button>`;

  categoriasCache.forEach((cat) => {
    const id = cat.idCategoria ?? cat.id;
    selectFiltro.innerHTML += `<option value="${id}">${cat.nome}</option>`;
    chipsContainer.innerHTML += `<button class="chip" data-cat="${id}">🏷️ ${cat.nome}</button>`;
    checkboxContainer.innerHTML += `
      <label class="checkbox-item">
        <input type="checkbox" name="catCheckbox" value="${id}" />
        <span>${cat.nome}</span>
      </label>`;
  });

  chipsContainer.querySelectorAll(".chip").forEach((chip) => {
    chip.onclick = () => {
      chipsContainer.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      selectFiltro.value = chip.dataset.cat;
      aplicarFiltrosEOrdenacao();
    };
  });
}

function aplicarFiltrosEOrdenacao() {
  const termo = document.getElementById("inputBusca").value.toLowerCase().trim();
  const catId = document.getElementById("selectFiltroCategoria").value;
  const ordem = document.getElementById("selectOrdenacao").value;

  let filtrados = pontosCache.filter((p) => {
    const nome = (p.nome || "").toLowerCase();
    const cidade = (p.cidade || "").toLowerCase();
    const descricao = (p.descricao || "").toLowerCase();
    const matchTexto = !termo || nome.includes(termo) || cidade.includes(termo) || descricao.includes(termo);

    const categorias = obterCategoriasDoPonto(p);
    const matchCat = !catId || categorias.some((c) => String(c.id) === String(catId));
    return matchTexto && matchCat;
  });

  if (ordem === "nome") filtrados.sort((a, b) => (a.nome || "").localeCompare(b.nome || ""));
  if (ordem === "tempo_asc") filtrados.sort((a, b) => Number(a.tempoVisita || 0) - Number(b.tempoVisita || 0));
  if (ordem === "tempo_desc") filtrados.sort((a, b) => Number(b.tempoVisita || 0) - Number(a.tempoVisita || 0));

  document.getElementById("contadorResultados").textContent =
    `${filtrados.length} ${filtrados.length === 1 ? "destino encontrado" : "destinos encontrados"}`;

  renderizarCardsPublicos(filtrados);
}

function renderizarCardsPublicos(lista) {
  const grid = document.getElementById("gridPontos");
  grid.innerHTML = "";

  if (!lista.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <h4>Nenhum ponto turístico encontrado</h4>
        <p>O catálogo ainda não possui destinos para este filtro ou o banco de dados está vazio.</p>
        <button class="btn btn-primary" onclick="document.getElementById('btnAbrirLogin').click()">
          + Cadastrar Primeiro Destino no Painel Admin
        </button>
      </div>`;
    return;
  }

  lista.forEach((p) => {
    const id = p.idPontoTuristico ?? p.id;
    const imgUrl = p.imagemCapa || PLACEHOLDER_IMG;
    const categorias = obterCategoriasDoPonto(p);
    const noRoteiro = roteiroIds.includes(id);
    const tagsHtml = categorias.map((c) => `<span class="tag">${c.nome}</span>`).join("");

    grid.innerHTML += `
      <article class="destino-card">
        <div class="card-img-wrapper">
          <img src="${imgUrl}" alt="${p.nome}" class="destino-img" onerror="this.src='${PLACEHOLDER_IMG}'" />
          <span class="badge-tempo">⏱️ ${formatarTempo(p.tempoVisita)}</span>
          <button class="btn-fav-card ${noRoteiro ? "saved" : ""}" onclick="alternarRoteiro(${id})" title="Adicionar ao Meu Roteiro">
            ${noRoteiro ? "✓" : "＋"}
          </button>
        </div>
        <div class="destino-body">
          <span class="destino-cidade">📍 ${p.cidade}</span>
          <h3 class="destino-title">${p.nome}</h3>
          <p class="destino-desc">${p.descricao}</p>
          <div class="tags">${tagsHtml}</div>
          <div class="card-footer-btns">
            <button class="btn btn-outline btn-sm" onclick="abrirDetalhes(${id})">Ver Detalhes</button>
            <button class="btn ${noRoteiro ? "btn-primary" : "btn-ghost"} btn-sm" onclick="alternarRoteiro(${id})">
              ${noRoteiro ? "No Roteiro ✓" : "+ Roteiro"}
            </button>
          </div>
        </div>
      </article>`;
  });
}

function alternarRoteiro(id) {
  if (roteiroIds.includes(id)) {
    roteiroIds = roteiroIds.filter((item) => item !== id);
    mostrarToast("Destino removido do seu roteiro.");
  } else {
    roteiroIds.push(id);
    mostrarToast("Destino adicionado ao seu roteiro!");
  }
  localStorage.setItem("turismo_roteiro", JSON.stringify(roteiroIds));
  atualizarBadgeRoteiro();
  aplicarFiltrosEOrdenacao();
  if (!document.getElementById("viewRoteiro").classList.contains("hidden")) renderizarRoteiro();
}

function atualizarBadgeRoteiro() {
  document.getElementById("badgeRoteiro").textContent = roteiroIds.length;
}

function renderizarRoteiro() {
  const selecionados = pontosCache.filter((p) => roteiroIds.includes(p.idPontoTuristico ?? p.id));
  const totalMin = selecionados.reduce((acc, p) => acc + Number(p.tempoVisita || 0), 0);
  document.getElementById("roteiroQtd").textContent = `${selecionados.length} locais`;
  document.getElementById("roteiroTempoTotal").textContent = formatarTempo(totalMin);

  const container = document.getElementById("listaRoteiro");
  container.innerHTML = "";
  if (!selecionados.length) {
    container.innerHTML = `<div class="empty-state"><h4>Seu roteiro está vazio</h4><p>Clique no botão "+ Roteiro" nos cards de destinos para montar seu itinerário.</p></div>`;
    return;
  }

  selecionados.forEach((p, index) => {
    const id = p.idPontoTuristico ?? p.id;
    container.innerHTML += `
      <article class="destino-card">
        <div class="card-img-wrapper">
          <img src="${p.imagemCapa || PLACEHOLDER_IMG}" class="destino-img" onerror="this.src='${PLACEHOLDER_IMG}'" />
          <span class="badge-tempo">Parada #${index + 1} • ${formatarTempo(p.tempoVisita)}</span>
        </div>
        <div class="destino-body">
          <span class="destino-cidade">📍 ${p.cidade}</span>
          <h3 class="destino-title">${p.nome}</h3>
          <p class="destino-desc">${p.descricao}</p>
          <button class="btn btn-danger btn-sm btn-block" onclick="alternarRoteiro(${id})">Remover do Roteiro</button>
        </div>
      </article>`;
  });
}

async function abrirDetalhes(id) {
  try {
    const p = await ApiService.buscarPontoPorId(id);
    const imgUrl = p.imagemCapa || PLACEHOLDER_IMG;
    const categorias = obterCategoriasDoPonto(p);
    document.getElementById("detalheTitulo").textContent = p.nome;
    document.getElementById("detalheConteudo").innerHTML = `
      <img src="${imgUrl}" alt="${p.nome}" style="width:100%; max-height:340px; object-fit:cover; border-radius:10px; margin-bottom:16px;" onerror="this.src='${PLACEHOLDER_IMG}'" />
      <div style="display:flex; gap:16px; flex-wrap:wrap; margin-bottom:12px; font-size:0.95rem;">
        <span><strong>📍 Cidade:</strong> ${p.cidade}</span>
        <span><strong>⏱️ Duração sugerida:</strong> ${formatarTempo(p.tempoVisita)}</span>
      </div>
      <p style="margin-bottom:16px; color:#334155; line-height:1.6;">${p.descricao}</p>
      <div class="tags">${categorias.map((c) => `<span class="tag">${c.nome}</span>`).join("")}</div>
    `;
    document.getElementById("modalDetalhes").classList.remove("hidden");
  } catch (err) {
    mostrarToast(err.message);
  }
}

function renderizarTabelaAdminPontos(filtro = "") {
  const tbody = document.getElementById("tabelaAdminPontos");
  tbody.innerHTML = "";
  const lista = pontosCache.filter(
    (p) =>
      (p.nome || "").toLowerCase().includes(filtro.toLowerCase()) ||
      (p.cidade || "").toLowerCase().includes(filtro.toLowerCase())
  );

  lista.forEach((p) => {
    const id = p.idPontoTuristico ?? p.id;
    const cats = obterCategoriasDoPonto(p).map((c) => c.nome).join(", ");
    tbody.innerHTML += `
      <tr>
        <td><img src="${p.imagemCapa || PLACEHOLDER_IMG}" class="thumb-table" onerror="this.src='${PLACEHOLDER_IMG}'" /></td>
        <td><strong>${p.nome}</strong><br><small class="muted-text">${p.cidade}</small></td>
        <td><small>${cats || "-"}</small></td>
        <td>${p.tempoVisita} min</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="prepararEdicaoPonto(${id})">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="removerPonto(${id})">Excluir</button>
        </td>
      </tr>`;
  });
}

function prepararEdicaoPonto(id) {
  const p = pontosCache.find((item) => (item.idPontoTuristico ?? item.id) === id);
  if (!p) return;
  document.getElementById("tituloFormPonto").textContent = `Editando: ${p.nome}`;
  document.getElementById("pontoId").value = id;
  document.getElementById("pontoNome").value = p.nome;
  document.getElementById("pontoCidade").value = p.cidade;
  document.getElementById("pontoTempo").value = p.tempoVisita;
  document.getElementById("pontoDescricao").value = p.descricao;

  if (p.imagemCapa) {
    document.getElementById("previewImagem").src = p.imagemCapa;
    document.getElementById("previewContainer").classList.remove("hidden");
  }

  const catIds = obterCategoriasDoPonto(p).map((c) => String(c.id));
  document.querySelectorAll('input[name="catCheckbox"]').forEach((cb) => {
    cb.checked = catIds.includes(cb.value);
  });
  document.getElementById("btnCancelarEdicaoPonto").classList.remove("hidden");
}

function resetarFormPonto() {
  document.getElementById("formPonto").reset();
  document.getElementById("pontoId").value = "";
  document.getElementById("tituloFormPonto").textContent = "Novo Ponto Turístico";
  document.getElementById("btnCancelarEdicaoPonto").classList.add("hidden");
  document.getElementById("previewContainer").classList.add("hidden");
}

async function removerPonto(id) {
  if (!confirm("Deseja realmente excluir este ponto turístico?")) return;
  try {
    await ApiService.excluirPonto(id);
    mostrarToast("Ponto turístico removido!");
    await carregarDadosIniciais();
  } catch (err) {
    mostrarToast(err.message);
  }
}

function renderizarTabelaAdminCategorias() {
  const tbody = document.getElementById("tabelaAdminCategorias");
  tbody.innerHTML = "";
  categoriasCache.forEach((c) => {
    const id = c.idCategoria ?? c.id;
    const nomeEscapado = (c.nome || "").replace(/'/g, "\\'");
    tbody.innerHTML += `
      <tr>
        <td>#${id}</td>
        <td><strong>${c.nome}</strong></td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="prepararEdicaoCategoria(${id}, '${nomeEscapado}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="removerCategoria(${id})">Excluir</button>
        </td>
      </tr>`;
  });
}

function prepararEdicaoCategoria(id, nome) {
  document.getElementById("tituloFormCategoria").textContent = "Editar Categoria";
  document.getElementById("categoriaId").value = id;
  document.getElementById("categoriaNome").value = nome;
  document.getElementById("btnCancelarEdicaoCat").classList.remove("hidden");
}

function resetarFormCategoria() {
  document.getElementById("formCategoria").reset();
  document.getElementById("categoriaId").value = "";
  document.getElementById("tituloFormCategoria").textContent = "Nova Categoria";
  document.getElementById("btnCancelarEdicaoCat").classList.add("hidden");
}

async function removerCategoria(id) {
  if (!confirm("Deseja excluir esta categoria?")) return;
  try {
    await ApiService.excluirCategoria(id);
    mostrarToast("Categoria removida!");
    await carregarDadosIniciais();
  } catch (err) {
    mostrarToast(err.message);
  }
}

async function carregarUsuariosAdmin() {
  const usuarios = await ApiService.listarUsuarios();
  const tbody = document.getElementById("tabelaAdminUsuarios");
  tbody.innerHTML = usuarios.map((u) => `
    <tr>
      <td>#${u.idUsuario ?? u.id}</td>
      <td><strong>${u.nome}</strong></td>
      <td>${u.email}</td>
      <td><span class="tag">${u.isAdmin ? "Administrador" : "Usuário"}</span></td>
    </tr>`).join("");
}

function configurarEventos() {
  document.getElementById("btnNavExplorar").onclick = () => alternarVisao("publica");
  document.getElementById("btnNavRoteiro").onclick = () => alternarVisao("roteiro");
  document.getElementById("btnNavAdmin").onclick = () => alternarVisao("admin");

  document.getElementById("inputBusca").oninput = aplicarFiltrosEOrdenacao;
  document.getElementById("selectFiltroCategoria").onchange = aplicarFiltrosEOrdenacao;
  document.getElementById("selectOrdenacao").onchange = aplicarFiltrosEOrdenacao;
  document.getElementById("buscaAdminPontos").oninput = (e) => renderizarTabelaAdminPontos(e.target.value);

  document.getElementById("btnLimparFiltros").onclick = () => {
    document.getElementById("inputBusca").value = "";
    document.getElementById("selectFiltroCategoria").value = "";
    document.getElementById("selectOrdenacao").value = "recentes";
    document.querySelectorAll(".chip").forEach((c, idx) => c.classList.toggle("active", idx === 0));
    aplicarFiltrosEOrdenacao();
  };

  document.getElementById("btnLimparRoteiro").onclick = () => {
    roteiroIds = [];
    localStorage.setItem("turismo_roteiro", "[]");
    atualizarBadgeRoteiro();
    renderizarRoteiro();
    aplicarFiltrosEOrdenacao();
  };

  document.getElementById("pontoImagem").onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      document.getElementById("previewImagem").src = URL.createObjectURL(file);
      document.getElementById("previewContainer").classList.remove("hidden");
    }
  };

  document.getElementById("btnAbrirLogin").onclick = () => document.getElementById("modalLogin").classList.remove("hidden");
  document.getElementById("btnFecharLogin").onclick = () => document.getElementById("modalLogin").classList.add("hidden");
  document.getElementById("btnFecharDetalhes").onclick = () => document.getElementById("modalDetalhes").classList.add("hidden");

  document.getElementById("btnLogout").onclick = () => {
    ApiService.clearSession();
    atualizarEstadoAuth();
    mostrarToast("Sessão encerrada.");
  };

  document.getElementById("formLogin").onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value;
    const senha = document.getElementById("loginSenha").value;
    const erroEl = document.getElementById("loginErro");
    try {
      erroEl.classList.add("hidden");
      const data = await ApiService.login(email, senha);
      const token = data.token || data.accessToken || data;
      ApiService.setSession(token, email);
      document.getElementById("modalLogin").classList.add("hidden");
      atualizarEstadoAuth();
      alternarVisao("admin");
      mostrarToast("Bem-vindo ao Painel Administrativo!");
    } catch (err) {
      erroEl.textContent = err.message;
      erroEl.classList.remove("hidden");
    }
  };

  const tabs = [
    { btn: "tabPontos", sec: "secAdminPontos" },
    { btn: "tabCategorias", sec: "secAdminCategorias" },
    { btn: "tabUsuarios", sec: "secAdminUsuarios" }
  ];
  tabs.forEach((t) => {
    document.getElementById(t.btn).onclick = () => {
      tabs.forEach((item) => {
        document.getElementById(item.sec).classList.toggle("hidden", item.btn !== t.btn);
        document.getElementById(item.btn).className = item.btn === t.btn ? "btn btn-primary" : "btn btn-outline";
      });
    };
  });

  document.getElementById("btnCancelarEdicaoPonto").onclick = resetarFormPonto;
  document.getElementById("formPonto").onsubmit = async (e) => {
    e.preventDefault();
    const id = document.getElementById("pontoId").value;
    const formData = new FormData();
    formData.append("Nome", document.getElementById("pontoNome").value);
    formData.append("Cidade", document.getElementById("pontoCidade").value);
    formData.append("TempoVisita", document.getElementById("pontoTempo").value);
    formData.append("Descricao", document.getElementById("pontoDescricao").value);

    const selecionadas = Array.from(document.querySelectorAll('input[name="catCheckbox"]:checked')).map((cb) => cb.value);
    if (!selecionadas.length) {
      mostrarToast("Selecione pelo menos uma categoria.");
      return;
    }
    selecionadas.forEach((catId) => formData.append("IdCategorias", catId));

    const fileInput = document.getElementById("pontoImagem");
    if (fileInput.files.length > 0) formData.append("ArquivoImagem", fileInput.files[0]);

    const btnSalvar = document.getElementById("btnSalvarPonto");
    btnSalvar.disabled = true;
    btnSalvar.textContent = "Enviando para Cloudinary...";

    try {
      if (id) {
        await ApiService.atualizarPonto(id, formData);
        mostrarToast("Destino atualizado com sucesso!");
      } else {
        await ApiService.criarPonto(formData);
        mostrarToast("Destino cadastrado e publicado!");
      }
      resetarFormPonto();
      await carregarDadosIniciais();
    } catch (err) {
      mostrarToast(err.message);
    } finally {
      btnSalvar.disabled = false;
      btnSalvar.textContent = "Salvar Destino";
    }
  };

  document.getElementById("btnCancelarEdicaoCat").onclick = resetarFormCategoria;
  document.getElementById("formCategoria").onsubmit = async (e) => {
    e.preventDefault();
    const id = document.getElementById("categoriaId").value;
    const nome = document.getElementById("categoriaNome").value;
    try {
      if (id) {
        await ApiService.atualizarCategoria(id, nome);
        mostrarToast("Categoria atualizada!");
      } else {
        await ApiService.criarCategoria(nome);
        mostrarToast("Categoria criada!");
      }
      resetarFormCategoria();
      await carregarDadosIniciais();
    } catch (err) {
      mostrarToast(err.message);
    }
  };
}