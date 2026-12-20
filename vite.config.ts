import { defineConfig } from "vite";
import { attachRaceRelay } from "./server/relay.mjs";

/** 터널 호스트는 와일드카드 없이 정확한 이름 1개만 받는다. */
function tunnelAllowedHosts(): string[] {
  const raw = (process.env.TUNNEL_HOST ?? process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? "").trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(raw)) return [];
  return [raw];
}

// 터널을 쓸 때만 현재 주소 1개를 넣는다.
// 예: TUNNEL_HOST=sand-fireplace-minor-rural.trycloudflare.com
// Vite 기본 변수 __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS 에도 같은 호스트 1개를 넣을 수 있다.
const allowedHosts = tunnelAllowedHosts();

export default defineConfig({
  // GitHub Pages 프로젝트 주소(/저장소이름/)에서도 그림과 스크립트가 열리게 상대 경로를 쓴다.
  base: "./",
  plugins: [
    {
      name: "race-relay",
      configureServer(server) {
        attachRaceRelay(server.httpServer);
      },
      configurePreviewServer(server) {
        attachRaceRelay(server.httpServer);
      },
    },
  ],
  server: {
    port: 5173,
    strictPort: true,
    host: "127.0.0.1",
    allowedHosts,
    fs: {
      strict: true,
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    host: "127.0.0.1",
  },
});
