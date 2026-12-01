// 디자인 시스템 견본: 지연 로딩으로 불러오는 "그림 스크립트" 예 (docs/ui-kit.html의 [data-lazy-scripts])
// 실제 시뮬레이션처럼 그림 자리를 채운다. 견본이라 뼈대가 보이도록 일부러 1초 늦춰 그림
(function () {
  "use strict";
  const DELAY = 1000;
  const box = document.querySelector(".kit-lazy");
  const fig = box && box.querySelector(".kit-lazy-fig");
  if (!fig) return;

  // 웨이퍼 위에 막이 다섯 층 쌓인 단면 (색은 tokens.css의 ALD 막 색)
  function draw() {
    let layers = "";
    for (let i = 0; i < 5; i++) {
      layers += `<rect class="kl-layer${i % 2 ? " is-alt" : ""}" x="40" y="${104 - i * 14}" width="520" height="14" rx="2"/>`;
    }
    fig.innerHTML = `<svg viewBox="0 0 600 160" role="img" aria-label="웨이퍼 위에 막이 다섯 층 쌓인 단면 (견본 그림)">
      <rect class="kl-wafer" x="20" y="118" width="560" height="26" rx="3"/>${layers}
      <text class="kl-label" x="40" y="30">불러온 그림: 막 5층 (견본)</text></svg>`;
  }
  function replay() {
    fig.innerHTML = "";
    fig.classList.add("ui-skel");
    setTimeout(() => { fig.classList.remove("ui-skel"); draw(); }, DELAY);
  }
  // lazy.js가 다 불러온 뒤(lazy:ready) 1초 동안 뼈대를 더 보여 주고 그림
  box.addEventListener("lazy:ready", replay, { once: true });
  window.UiKitLazy = { replay };
})();
