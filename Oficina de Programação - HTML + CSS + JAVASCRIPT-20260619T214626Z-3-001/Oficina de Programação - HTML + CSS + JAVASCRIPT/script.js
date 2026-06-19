// =====================================================================
// FlipDumbo - lógica do jogo (estilo Flappy Bird)
// =====================================================================

// ---------- Elementos da tela ----------
const areaJogo          = document.getElementById('area-jogo');
const telaInicial        = document.getElementById('Jogar');
const telaFinal          = document.getElementById('JogarNovamente');
const btnIniciar         = document.getElementById('iniciar');
const btnRecomecar       = document.getElementById('recomencar');
const dumboEl            = document.getElementById('dumbo-personagem');
const obstaculosContainer = document.getElementById('grupo-obstaculos');

const pontuacaoAtualEl = document.getElementById('pontuacao-atual');
const recordeAtualEl   = document.getElementById('recorde-atual');
const tempoAtualEl     = document.getElementById('tempo-atual');
const pontoFinalEl     = document.getElementById('ponto-final');
const recordeFinalEl   = document.getElementById('recorde-final');

// ---------- Constantes do jogo ----------
const GRAVIDADE        = 1800;   // px/s^2
const FORCA_PULO       = -480;   // px/s (negativo = sobe)
const VELOCIDADE_MAX_QUEDA = 700; // px/s
const LARGURA_DUMBO    = 100;
const ALTURA_DUMBO     = 100;
const MARGEM_HITBOX    = 20;     // encolhe a hitbox do Dumbo pra ficar justo (mais "justo" com o jogador)
const LARGURA_CANO     = 80;
const ALTURA_CHAO      = 60;
const VAO_INICIAL      = 230;    // espaço vertical entre os canos
const VAO_MINIMO       = 160;
const VELOCIDADE_INICIAL_CANO = 260; // px/s
const VELOCIDADE_MAX_CANO     = 420;
const INTERVALO_SPAWN  = 1500;   // ms entre canos novos

// ---------- Recorde salvo ----------
let recorde = parseInt(localStorage.getItem('flipdumbo_recorde'), 10) || 0;
recordeAtualEl.textContent = recorde;

// ---------- Estado do jogo ----------
let estado = 'inicio'; // 'inicio' | 'jogando' | 'fim'
let dumboTop = 0;
let velocidadeDumbo = 0;
let pontuacao = 0;
let tempoDecorrido = 0;
let velocidadeCano = VELOCIDADE_INICIAL_CANO;
let vaoAtual = VAO_INICIAL;
let tempoDesdeUltimoSpawn = 0;
let canos = []; // { x, gapTop, gapHeight, pontuado, elTopo, elBase }
let ultimoFrame = null;
let animacaoId = null;

// ---------- Util ----------
function alturaArea() {
    return areaJogo.clientHeight;
}
function larguraArea() {
    return areaJogo.clientWidth;
}

// ---------- Preparar / resetar o jogo ----------
function resetarJogo() {
    // limpa canos antigos da tela
    obstaculosContainer.innerHTML = '';
    canos = [];

    pontuacao = 0;
    tempoDecorrido = 0;
    velocidadeCano = VELOCIDADE_INICIAL_CANO;
    vaoAtual = VAO_INICIAL;
    tempoDesdeUltimoSpawn = 0;

    dumboTop = alturaArea() / 2 - ALTURA_DUMBO / 2;
    velocidadeDumbo = 0;

    pontuacaoAtualEl.textContent = '0';
    tempoAtualEl.textContent = '0';

    dumboEl.style.top = dumboTop + 'px';
    dumboEl.style.transform = 'rotate(0deg)';
}

// ---------- Iniciar o jogo ----------
function comecarJogo() {
    resetarJogo();
    estado = 'jogando';

    telaInicial.classList.add('escondido');
    telaFinal.classList.add('escondido');
    dumboEl.classList.remove('flutuando');

    ultimoFrame = null;
    if (animacaoId) cancelAnimationFrame(animacaoId);
    animacaoId = requestAnimationFrame(loopJogo);
}

// ---------- Pular ----------
function pular() {
    if (estado !== 'jogando') return;
    velocidadeDumbo = FORCA_PULO;
}

// ---------- Criar um novo par de canos ----------
function criarCano() {
    const alturaTotal = alturaArea() - ALTURA_CHAO;
    const margem = 50;
    const gapTop = margem + Math.random() * (alturaTotal - vaoAtual - margem * 2);

    const elTopo = document.createElement('div');
    elTopo.className = 'pipe pipe-top';
    elTopo.style.left = larguraArea() + 'px';
    elTopo.style.height = gapTop + 'px';
    elTopo.innerHTML = '<img src="IMG/Obstaculo/pipe_top.png" alt="Cano">';

    const elBase = document.createElement('div');
    elBase.className = 'pipe pipe-bottom';
    elBase.style.left = larguraArea() + 'px';
    elBase.style.height = (alturaTotal - gapTop - vaoAtual) + 'px';
    elBase.innerHTML = '<img src="IMG/Obstaculo/pipe_bottom.png" alt="Cano">';

    obstaculosContainer.appendChild(elTopo);
    obstaculosContainer.appendChild(elBase);

    canos.push({
        x: larguraArea(),
        gapTop,
        gapHeight: vaoAtual,
        pontuado: false,
        elTopo,
        elBase
    });
}

// ---------- Checar colisão (AABB) ----------
function checarColisao() {
    const esquerdaDumbo = larguraArea() * 0.15 + MARGEM_HITBOX;
    const direitaDumbo  = larguraArea() * 0.15 + LARGURA_DUMBO - MARGEM_HITBOX;
    const topoDumbo     = dumboTop + MARGEM_HITBOX;
    const baseDumbo     = dumboTop + ALTURA_DUMBO - MARGEM_HITBOX;

    // chão
    if (dumboTop + ALTURA_DUMBO >= alturaArea() - ALTURA_CHAO) {
        return true;
    }
    // teto: apenas impede de sair, não mata
    if (dumboTop <= 0) {
        dumboTop = 0;
        velocidadeDumbo = 0;
    }

    for (const cano of canos) {
        const esquerdaCano = cano.x;
        const direitaCano  = cano.x + LARGURA_CANO;

        const colideHorizontal = direitaDumbo > esquerdaCano && esquerdaDumbo < direitaCano;
        if (!colideHorizontal) continue;

        const dentroDoVao = topoDumbo > cano.gapTop && baseDumbo < cano.gapTop + cano.gapHeight;
        if (!dentroDoVao) {
            return true;
        }
    }
    return false;
}

// ---------- Loop principal ----------
function loopJogo(timestampMs) {
    if (estado !== 'jogando') return;

    if (ultimoFrame === null) ultimoFrame = timestampMs;
    let dt = (timestampMs - ultimoFrame) / 1000; // segundos
    ultimoFrame = timestampMs;
    dt = Math.min(dt, 0.05); // evita saltos grandes se a aba ficar em segundo plano

    // tempo decorrido
    tempoDecorrido += dt;
    tempoAtualEl.textContent = Math.floor(tempoDecorrido);

    // física do Dumbo
    velocidadeDumbo += GRAVIDADE * dt;
    velocidadeDumbo = Math.min(velocidadeDumbo, VELOCIDADE_MAX_QUEDA);
    dumboTop += velocidadeDumbo * dt;

    // rotação visual de acordo com a velocidade (mergulhando ou subindo)
    const rotacao = Math.max(-25, Math.min(60, velocidadeDumbo / 10));
    dumboEl.style.transform = `rotate(${rotacao}deg)`;
    dumboEl.style.top = dumboTop + 'px';

    // spawn de canos
    tempoDesdeUltimoSpawn += dt * 1000;
    if (tempoDesdeUltimoSpawn >= INTERVALO_SPAWN) {
        tempoDesdeUltimoSpawn = 0;
        criarCano();
    }

    // mover canos, pontuar e remover os que saíram da tela
    const esquerdaDumbo = larguraArea() * 0.15;
    for (let i = canos.length - 1; i >= 0; i--) {
        const cano = canos[i];
        cano.x -= velocidadeCano * dt;
        cano.elTopo.style.left = cano.x + 'px';
        cano.elBase.style.left = cano.x + 'px';

        if (!cano.pontuado && cano.x + LARGURA_CANO < esquerdaDumbo) {
            cano.pontuado = true;
            somarPonto();
        }

        if (cano.x + LARGURA_CANO < -10) {
            cano.elTopo.remove();
            cano.elBase.remove();
            canos.splice(i, 1);
        }
    }

    // dificuldade progressiva
    velocidadeCano = Math.min(VELOCIDADE_MAX_CANO, VELOCIDADE_INICIAL_CANO + pontuacao * 6);
    vaoAtual = Math.max(VAO_MINIMO, VAO_INICIAL - pontuacao * 3);

    // colisão
    if (checarColisao()) {
        fimDeJogo();
        return;
    }

    animacaoId = requestAnimationFrame(loopJogo);
}

// ---------- Pontuação ----------
function somarPonto() {
    pontuacao++;
    pontuacaoAtualEl.textContent = pontuacao;

    if (pontuacao > recorde) {
        recorde = pontuacao;
        recordeAtualEl.textContent = recorde;
        localStorage.setItem('flipdumbo_recorde', recorde);
    }
}

// ---------- Fim de jogo ----------
function fimDeJogo() {
    estado = 'fim';
    if (animacaoId) cancelAnimationFrame(animacaoId);

    if (pontuacao > recorde) {
        recorde = pontuacao;
        localStorage.setItem('flipdumbo_recorde', recorde);
    }

    pontoFinalEl.textContent = pontuacao;
    recordeFinalEl.textContent = recorde;

    telaFinal.classList.remove('escondido');
    dumboEl.classList.add('flutuando');
}

// ---------- Eventos ----------
btnIniciar.addEventListener('click', comecarJogo);
btnRecomecar.addEventListener('click', comecarJogo);

window.addEventListener('keydown', (evento) => {
    if (evento.code === 'Space') {
        evento.preventDefault();
        if (estado === 'jogando') {
            pular();
        } else if (estado === 'inicio') {
            comecarJogo();
        } else if (estado === 'fim') {
            comecarJogo();
        }
    }
});

areaJogo.addEventListener('pointerdown', () => {
    if (estado === 'jogando') pular();
});

window.addEventListener('resize', () => {
    if (estado !== 'jogando') {
        dumboTop = alturaArea() / 2 - ALTURA_DUMBO / 2;
        dumboEl.style.top = dumboTop + 'px';
    }
});

// ---------- Estado inicial da tela ----------
dumboEl.classList.add('flutuando');
resetarJogo();
