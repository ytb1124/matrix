import html from "../../public/files/audio-toolkit/sound-tools.html";

const path = "/files/audio-toolkit/sound-tools";
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=0, must-revalidate",
};

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" || request.method === "HEAD") {
      if (url.pathname === path) {
        return new Response(request.method === "HEAD" ? null : html, { headers });
      }
      if (url.pathname === path + ".html" || url.pathname === path + "/") {
        return new Response(null, {
          status: 307,
          headers: { Location: path + url.search },
        });
      }
    }
    return fetch(request);
  },
};
