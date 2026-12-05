const API_BASE_URL = "http://localhost:5000/api";

const ApiService = {
  getToken() {
    return localStorage.getItem("turismo_token");
  },

  setSession(token, email) {
    localStorage.setItem("turismo_token", token);
    localStorage.setItem("turismo_email", email);
  },

  clearSession() {
    localStorage.removeItem("turismo_token");
    localStorage.removeItem("turismo_email");
  },

  getHeaders(isFormData = false) {
    const headers = {};
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (!isFormData) headers["Content-Type"] = "application/json";
    return headers;
  },

  async login(email, senha) {
    const res = await fetch(`${API_BASE_URL}/Login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha })
    });
    if (!res.ok) throw new Error("E-mail ou senha inválidos.");
    return await res.json();
  },

  async listarPontos() {
    const res = await fetch(`${API_BASE_URL}/PontoTuristico`);
    if (!res.ok) throw new Error("Erro ao carregar pontos turísticos.");
    const raw = await res.json();
    const lista = Array.isArray(raw) ? raw : (raw.dados || raw.items || []);
    return lista.map((p) => ({
      ...p,
      id: p.idPontoTuristico ?? p.id,
      nome: p.nome || "",
      cidade: p.cidade || "",
      descricao: p.descricao || "",
      tempoVisita: Number(p.tempoVisita || 0),
      categorias: Array.isArray(p.categorias)
        ? p.categorias
        : (Array.isArray(p.idCategoria) ? p.idCategoria : [])
    }));
  },

  async buscarPontoPorId(id) {
    const res = await fetch(`${API_BASE_URL}/PontoTuristico/${id}`);
    if (!res.ok) throw new Error("Ponto turístico não encontrado.");
    const p = await res.json();
    return {
      ...p,
      id: p.idPontoTuristico ?? p.id,
      nome: p.nome || "",
      cidade: p.cidade || "",
      descricao: p.descricao || "",
      tempoVisita: Number(p.tempoVisita || 0),
      categorias: Array.isArray(p.categorias)
        ? p.categorias
        : (Array.isArray(p.idCategoria) ? p.idCategoria : [])
    };
  },

  async criarPonto(formData) {
    const res = await fetch(`${API_BASE_URL}/PontoTuristico`, {
      method: "POST",
      headers: this.getHeaders(true),
      body: formData
    });
    if (!res.ok) {
      let msg = "Erro ao cadastrar ponto turístico.";
      try {
        const text = await res.text();
        if (text) {
          try {
            const json = JSON.parse(text);
            msg = json.mensagem || json.title || text;
          } catch (_) {
            msg = text;
          }
        }
      } catch (_) {}
      throw new Error(msg);
    }
    return await res.json();
  },

  async atualizarPonto(id, formData) {
    const res = await fetch(`${API_BASE_URL}/PontoTuristico/${id}`, {
      method: "PUT",
      headers: this.getHeaders(true),
      body: formData
    });
    if (!res.ok) {
      let msg = "Erro ao atualizar ponto turístico.";
      try {
        const text = await res.text();
        if (text) msg = text;
      } catch (_) {}
      throw new Error(msg);
    }
  },

  async excluirPonto(id) {
    const res = await fetch(`${API_BASE_URL}/PontoTuristico/${id}`, {
      method: "DELETE",
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error("Erro ao excluir ponto turístico.");
  },

  async listarCategorias() {
    const res = await fetch(`${API_BASE_URL}/Categoria`);
    if (!res.ok) throw new Error("Erro ao carregar categorias.");
    const raw = await res.json();
    const lista = Array.isArray(raw) ? raw : (raw.dados || raw.items || []);
    return lista.map((c) => ({
      ...c,
      id: c.idCategoria ?? c.id,
      nome: c.nome ?? c.nomeCategoria ?? ""
    }));
  },

  async criarCategoria(nome) {
    const res = await fetch(`${API_BASE_URL}/Categoria`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ nome })
    });
    if (!res.ok) {
      let msg = "Erro ao criar categoria.";
      try {
        const erro = await res.json();
        if (erro.mensagem) msg = erro.mensagem;
      } catch (_) {}
      throw new Error(msg);
    }
    return await res.json();
  },

  async atualizarCategoria(id, nome) {
    const res = await fetch(`${API_BASE_URL}/Categoria/${id}`, {
      method: "PUT",
      headers: this.getHeaders(),
      body: JSON.stringify({ idCategoria: Number(id), nome })
    });
    if (!res.ok) throw new Error("Erro ao atualizar categoria.");
  },

  async excluirCategoria(id) {
    const res = await fetch(`${API_BASE_URL}/Categoria/${id}`, {
      method: "DELETE",
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error("Erro ao excluir categoria.");
  },

  async listarUsuarios() {
    const res = await fetch(`${API_BASE_URL}/Usuario`, {
      headers: this.getHeaders()
    });
    if (!res.ok) return [];
    const raw = await res.json();
    const lista = Array.isArray(raw) ? raw : (raw.dados || raw.items || []);
    return lista.map((u) => ({
      ...u,
      id: u.idUsuario ?? u.id
    }));
  }
};