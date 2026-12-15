/* Cardápio digital: categorias, carrinho e pedido pelo WhatsApp. Sem rede, sem armazenamento obrigatório.
   Roda de novo a cada recarga da prévia do editor; tudo aqui é idempotente. */
(function () {
  "use strict";
  if (window.__zbCardapio) return;
  window.__zbCardapio = true;

  var doc = document;
  var reduz = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };

  /* 1. Itens de exemplo: se o editor já desenhou a lista (o <template> sumiu), os exemplos saem. */
  $$("[data-zb-lista]").forEach(function (lista) {
    var temTemplate = $$(":scope > template", lista).length > 0;
    if (!temTemplate) $$(":scope > [data-zb-exemplo]", lista).forEach(function (e) { e.remove(); });
  });

  /* 2. Cor do texto sobre a cor principal (o cliente pode escolher qualquer cor). */
  function corTexto(varNome, alvo) {
    var v = getComputedStyle(doc.documentElement).getPropertyValue(varNome).trim();
    var m = /^#?([0-9a-f]{6})$/i.exec(v);
    if (!m) return;
    var n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var lum = function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    var L = 0.2126 * lum(r) + 0.7152 * lum(g) + 0.0722 * lum(b);
    doc.documentElement.style.setProperty(alvo, L > 0.45 ? "#111111" : "#ffffff");
  }
  corTexto("--zb-cor", "--zb-on");
  corTexto("--zb-cor2", "--zb-on2");

  /* 3. Itens: preço, foto, botão. */
  var itens = [];
  $$(".it").forEach(function (el, i) {
    if (el.closest("template")) return;
    var nome = ($(".it-nome", el) || {}).textContent || "";
    var precoTxt = (($(".it-preco-v", el) || {}).textContent || "").trim();
    var valor = parseFloat(precoTxt.replace(/\./g, "").replace(",", ".")) || 0;
    var img = $("img", el);
    if (!img || img.hasAttribute("hidden") || !img.getAttribute("src")) el.classList.add("sem-foto");
    var desc = $(".it-desc", el);
    if (desc && !desc.textContent.trim()) desc.setAttribute("hidden", "");
    var add = $(".it-add", el);
    if (valor <= 0) {
      el.classList.add("incluso");
      var pr = $(".it-preco", el);
      if (pr) pr.textContent = "Incluso";
      if (add) add.remove();
      return;
    }
    var item = { id: "i" + i, nome: nome.trim(), valor: valor, el: el };
    itens.push(item);
    if (add && !add.__zb) {
      add.__zb = true;
      add.setAttribute("aria-label", "Adicionar " + item.nome + " ao pedido");
      add.addEventListener("click", function () { mudar(item, 1); pop(add); });
    }
  });

  /* 4. Seções vazias saem; categorias montam a navegação. */
  var secoes = $$(".sec").filter(function (s) {
    var tem = $$(".it", s).some(function (i) { return !i.closest("template"); });
    if (!tem) s.setAttribute("hidden", "");
    return tem && !s.hasAttribute("hidden");
  });
  var nav = $(".cats-lista");
  if (nav && !nav.__zb) {
    nav.__zb = true;
    secoes.forEach(function (s) {
      var t = ($("h2", s) || {}).textContent || "";
      var a = doc.createElement("a");
      a.href = "#" + s.id;
      a.className = "cat";
      a.textContent = t.trim();
      var n = $$(".it", s).filter(function (i) { return !i.closest("template"); }).length;
      var c = doc.createElement("span");
      c.className = "cat-n";
      c.textContent = String(n);
      a.appendChild(c);
      a.addEventListener("click", function (e) {
        e.preventDefault();
        s.scrollIntoView({ behavior: reduz ? "auto" : "smooth", block: "start" });
      });
      nav.appendChild(a);
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          $$(".cat", nav).forEach(function (c) {
            var on = c.getAttribute("href") === "#" + e.target.id;
            c.classList.toggle("ativo", on);
            if (on && c.scrollIntoView && nav.scrollWidth > nav.clientWidth)
              nav.scrollTo({ left: c.offsetLeft - 16, behavior: reduz ? "auto" : "smooth" });
          });
        });
      }, { rootMargin: "-30% 0px -60% 0px" });
      secoes.forEach(function (s) { io.observe(s); });
    }
  }

  /* 5. Busca (nos modelos que têm o campo). */
  var busca = $(".busca input");
  if (busca && !busca.__zb) {
    busca.__zb = true;
    var semAcento = function (t) { return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
    busca.addEventListener("input", function () {
      var q = semAcento(busca.value.trim());
      $$(".it").forEach(function (el) {
        if (el.closest("template")) return;
        el.classList.toggle("oculto", !!q && semAcento(el.textContent).indexOf(q) < 0);
      });
      secoes.forEach(function (s) {
        var vis = $$(".it", s).some(function (i) { return !i.closest("template") && !i.classList.contains("oculto"); });
        s.classList.toggle("oculto", !vis);
      });
    });
  }

  /* 6. Entrada em cena ao rolar. */
  var rv = $$(".rv");
  if (!reduz && "IntersectionObserver" in window) {
    doc.documentElement.classList.add("fx");
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io2.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    rv.forEach(function (el, i) { el.style.setProperty("--d", (i % 6) * 60 + "ms"); io2.observe(el); });
    $$(".it").forEach(function (el, i) {
      if (el.closest("template")) return;
      el.classList.add("rv");
      el.style.setProperty("--d", (i % 4) * 50 + "ms");
      io2.observe(el);
    });
  }
  function pop(el) {
    if (reduz) return;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  /* 7. Iniciais quando não há logo. */
  $$(".marca").forEach(function (m) {
    var img = $("img", m), ini = $(".inicial", m);
    var nome = (($("[data-zb='negocio.nome']") || {}).textContent || "").trim();
    if (ini) ini.textContent = nome ? nome.charAt(0).toUpperCase() : "";
    if (img && (img.hasAttribute("hidden") || !img.getAttribute("src"))) m.classList.add("sem-logo");
  });

  /* 8. Carrinho. */
  var cesta = {};
  var brl = function (v) { return "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
  var btnCesta = $(".cesta-btn"), gaveta = $(".gaveta"), lista = $(".gaveta-itens"), total = $(".gaveta-total-v");
  var cont = $(".cesta-n"), barra = $(".barra-pedido");
  function mudar(item, d) {
    var q = (cesta[item.id] ? cesta[item.id].q : 0) + d;
    if (q <= 0) delete cesta[item.id];
    else cesta[item.id] = { item: item, q: q };
    desenhar();
  }
  function soma() {
    var t = 0, n = 0;
    Object.keys(cesta).forEach(function (k) { t += cesta[k].q * cesta[k].item.valor; n += cesta[k].q; });
    return { t: t, n: n };
  }
  function desenhar() {
    var s = soma();
    if (cont) { cont.textContent = String(s.n); cont.hidden = s.n === 0; pop(cont); }
    if (barra) {
      barra.hidden = s.n === 0;
      var bt = $(".barra-total", barra);
      if (bt) bt.textContent = s.n + (s.n === 1 ? " item · " : " itens · ") + brl(s.t);
    }
    if (total) total.textContent = brl(s.t);
    if (!lista) return;
    lista.textContent = "";
    var ks = Object.keys(cesta);
    var vazio = $(".gaveta-vazia");
    if (vazio) vazio.hidden = ks.length > 0;
    ks.forEach(function (k) {
      var c = cesta[k];
      var li = doc.createElement("li");
      li.className = "gi";
      var nm = doc.createElement("span");
      nm.className = "gi-nome";
      nm.textContent = c.item.nome;
      var pr = doc.createElement("span");
      pr.className = "gi-preco";
      pr.textContent = brl(c.item.valor * c.q);
      var q = doc.createElement("span");
      q.className = "gi-q";
      var menos = doc.createElement("button");
      menos.type = "button";
      menos.textContent = "−";
      menos.setAttribute("aria-label", "Tirar um " + c.item.nome);
      menos.addEventListener("click", function () { mudar(c.item, -1); });
      var n = doc.createElement("output");
      n.textContent = String(c.q);
      var mais = doc.createElement("button");
      mais.type = "button";
      mais.textContent = "+";
      mais.setAttribute("aria-label", "Pôr mais um " + c.item.nome);
      mais.addEventListener("click", function () { mudar(c.item, 1); });
      q.appendChild(menos); q.appendChild(n); q.appendChild(mais);
      li.appendChild(nm); li.appendChild(q); li.appendChild(pr);
      lista.appendChild(li);
    });
    atualizarLink();
  }
  function waBase() {
    var a = $(".wa-flutuante");
    var h = a && a.getAttribute("href");
    if (!h || a.hasAttribute("hidden")) return "";
    return h.split("?")[0];
  }
  function atualizarLink() {
    var enviar = $(".enviar");
    if (!enviar) return;
    var base = waBase();
    var s = soma();
    var nomeLoja = (($("[data-zb='negocio.nome']") || {}).textContent || "").trim();
    var linhas = ["Olá" + (nomeLoja ? ", " + nomeLoja : "") + "! Quero fazer um pedido:", ""];
    Object.keys(cesta).forEach(function (k) {
      var c = cesta[k];
      linhas.push(c.q + "x " + c.item.nome + " — " + brl(c.item.valor * c.q));
    });
    linhas.push("", "Total: " + brl(s.t));
    var tipo = $(".f-tipo:checked"), nome = $(".f-nome"), end = $(".f-end"), obs = $(".f-obs");
    if (nome && nome.value.trim()) linhas.push("Nome: " + nome.value.trim());
    if (tipo) linhas.push("Como: " + tipo.value);
    if (end && end.value.trim()) linhas.push((tipo && tipo.value === "Consumir no local" ? "Mesa: " : "Endereço: ") + end.value.trim());
    if (obs && obs.value.trim()) linhas.push("Observação: " + obs.value.trim());
    var ok = !!base && s.n > 0;
    enviar.classList.toggle("off", !ok);
    enviar.setAttribute("aria-disabled", ok ? "false" : "true");
    if (ok) enviar.setAttribute("href", base + "?text=" + encodeURIComponent(linhas.join("\n")));
    else enviar.removeAttribute("href");
    var aviso = $(".sem-wa");
    if (aviso) aviso.hidden = !!base;
  }
  $$(".f-tipo, .f-nome, .f-end, .f-obs").forEach(function (f) {
    if (f.__zb) return;
    f.__zb = true;
    f.addEventListener("input", atualizarLink);
    f.addEventListener("change", function () {
      var tipo = $(".f-tipo:checked"), rot = $(".f-end-rot"), end = $(".f-end");
      if (tipo && rot && end) {
        var mesa = tipo.value === "Consumir no local", ret = tipo.value === "Retirar no balcão";
        rot.textContent = mesa ? "Número da mesa" : "Endereço de entrega";
        end.closest(".campo").hidden = ret;
      }
      atualizarLink();
    });
  });
  var ultimoFoco = null;
  function abrir() {
    if (!gaveta) return;
    ultimoFoco = doc.activeElement;
    gaveta.hidden = false;
    doc.body.classList.add("travado");
    requestAnimationFrame(function () { gaveta.classList.add("aberta"); });
    var f = $(".gaveta-fechar", gaveta);
    if (f) f.focus();
  }
  function fechar() {
    if (!gaveta) return;
    gaveta.classList.remove("aberta");
    doc.body.classList.remove("travado");
    setTimeout(function () { gaveta.hidden = true; }, reduz ? 0 : 250);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }
  $$(".cesta-btn, .barra-pedido").forEach(function (b) { if (!b.__zb) { b.__zb = true; b.addEventListener("click", abrir); } });
  $$(".gaveta-fechar, .gaveta-fundo").forEach(function (b) { if (!b.__zb) { b.__zb = true; b.addEventListener("click", fechar); } });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && gaveta && !gaveta.hidden) fechar(); });
  var enviar = $(".enviar");
  if (enviar && !enviar.__zb) {
    enviar.__zb = true;
    enviar.addEventListener("click", function (e) { if (enviar.classList.contains("off")) e.preventDefault(); });
  }
  desenhar();

  /* 9. Ano no rodapé. */
  $$(".ano").forEach(function (a) { a.textContent = String(new Date().getFullYear()); });
})();
