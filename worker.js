import { connect } from "cloudflare:sockets";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const host = url.searchParams.get("host") || "hsindo20.teamobi.com";
    const port = parseInt(url.searchParams.get("port") || "19130");
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("ok", { status: 200 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    let socket, writer;
    try {
      socket = connect({ hostname: host, port });
      await socket.opened;
      server.send("OPENED");
      writer = socket.writable.getWriter();
    } catch (e) {
      server.send("ERR:" + e.message);
      return new Response(null, { status: 101, webSocket: client });
    }
    const reader = socket.readable.getReader();
    (async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          server.send(value);
        }
        server.send("EOF");
      } catch (e) {
        try { server.send("RERR:" + e.message); } catch (_) {}
      }
    })();
    server.addEventListener("message", async (ev) => {
      const data = typeof ev.data === "string"
        ? new TextEncoder().encode(ev.data)
        : new Uint8Array(await new Response(ev.data).arrayBuffer());
      server.send("WROTE:"+data.length); await writer.write(data); server.send("FLUSHED");
    });
    return new Response(null, { status: 101, webSocket: client });
  },
};
