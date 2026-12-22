// The host is present from module initialization so the 2.5D room can pause while it is visible.
export function mountChat(stage) {
  const host=document.createElement('section');
  host.className='chat-preview';
  host.hidden=true;
  host.setAttribute('role','dialog');
  host.setAttribute('aria-modal','true');
  host.setAttribute('aria-label','聊天');
  const root=host.attachShadow({mode:'open'});
  const css=new URL('./air.css?v=20261223a',import.meta.url).href;
  root.innerHTML=`<link rel="stylesheet" href="${css}">
  <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:0;height:0;position:absolute" focusable="false"><defs><filter id="alpha-key" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="1.52" intercept="-.52"/></feComponentTransfer></filter></defs></svg>
<main class="device" id="chat" aria-label="聊天">
        <div class="wall" aria-hidden="true"></div>
        <div class="surface">
          <header class="navbar">
            <button class="round" id="back" type="button" aria-label="返回客厅"></button>
            <strong id="title" dir="auto" aria-live="polite"></strong>
            <button class="round" id="more" type="button" aria-label="更多" aria-haspopup="menu" aria-expanded="false"></button>
          </header>
          <div id="appNote" role="status" hidden></div>
          <div class="feedBox">
            <section class="feed" id="feed" aria-label="聊天记录" tabindex="0">
              <button class="moreHistory" id="older" hidden type="button">加载更早记录</button>
              <div id="entries"></div>
            </section>
            <button id="restoreSearch" class="smallPill" hidden>返回查找结果</button>
          </div>
          <footer class="bottom">
            <div class="draftBox">
              <div class="replyBox" hidden><p></p><button aria-label="取消引用" type="button" id="unquote"></button></div>
              <form id="compose" autocomplete="off">
                <button class="emote" id="emote" aria-label="meu 表情" aria-expanded="false" type="button"></button>
                <textarea id="entry" aria-label="输入消息" placeholder="发消息…" rows="1" enterkeyhint="enter" dir="auto"></textarea>
                <button id="send" class="post" type="submit" disabled aria-label="发送"></button>
              </form>
            </div>
            <div class="readonly" hidden><span>历史记录仅供查看</span><button id="rebind" type="button">重新绑定</button></div>
            <div id="tray" aria-label="meu 表情" hidden></div>
          </footer>
          <button id="latest" class="smallPill" aria-label="回到最新消息" hidden></button>
        </div>
        <section id="panel" class="panel" hidden aria-label="聊天选项"></section>
        <section id="layer" hidden></section>
        <div id="toast" role="status" aria-live="polite" hidden></div>
      </main>`;
  stage.append(host);
  return {host,root};
}
