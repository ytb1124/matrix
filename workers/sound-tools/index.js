import soundTools from "../../public/files/audio-toolkit/sound-tools.html";
import stereoMicrophone from "../../public/files/audio-toolkit/stereo-microphone.html";
import unisonAudio from "../../public/files/audio-toolkit/unison-audio.html";

const tools = new Map([
  ["/files/audio-toolkit/sound-tools", soundTools],
  ["/files/audio-toolkit/stereo-microphone", stereoMicrophone],
  ["/files/audio-toolkit/unison-audio", unisonAudio],
]);
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=0, must-revalidate",
};

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" || request.method === "HEAD") {
      const path = url.pathname.replace(/(?:\.html|\/)$/, "");
      const html = tools.get(path);
      if (html && url.pathname === path) {
        return new Response(request.method === "HEAD" ? null : html, { headers });
      }
      if (html) {
        return new Response(null, {
          status: 307,
          headers: { Location: path + url.search },
        });
      }
    }
    return fetch(request);
  },
};
